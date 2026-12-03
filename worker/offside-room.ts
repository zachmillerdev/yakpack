// One Offside room (with friends). Each room code maps to one instance of this Durable Object, which holds the room's
// state and every player's WebSocket. Like the other rooms it uses WebSocket hibernation: state is saved to storage and
// reloaded when the room wakes, so an idle room costs nothing.
//
// The rules: a question at a time ("most goals, with at most 0 titles"). Everyone picks one footballer; the picks stay
// hidden (only who has answered shows) until everyone has answered or time's up. Then the reveal: each pick, its
// numbers and its points out of 100 (against the best possible answer, less 25% a title over the limit, say). The host
// moves on to the next question, and after the last, the standings, which are saved.
import { DurableObject } from "cloudflare:workers";
import {
  PING,
  PONG,
  cleanName,
  type Answer,
  type ClientMessage,
  type JoinError,
  type Phase,
  type RoomView,
  type ServerMessage,
  type Settings,
} from "../src/games/offside/protocol";
import { ANSWER_SECONDS, GAME, MAX_PLAYERS, QUESTION_COUNTS } from "../src/games/offside/settings";
import { isSingleSeason } from "../src/games/offside/filters";
import {
  FRIENDS_QUESTIONS,
  filterOf,
  getPlayer,
  kindOf,
  knows,
  pickPoints,
  roundOf,
  statOf,
  type Question,
} from "../src/games/offside/data";
import type { Env } from "./env";
import { defaultName, isDefaultName } from "../src/lib/rooms/names";
import { moveRoom, movedResponse, openResponse } from "./room-codes";
import type { MovedMessage } from "../src/lib/rooms/switch";
import { saveGameSummary } from "./history";
import { USER_HEADER } from "./session";
import { announceSaved } from "./db";
import { acceptScreen, dropSilentScreens, nextScreenCheck, SCREEN } from "./screens";

interface Player {
  id: string;
  name: string;
  /** Secret the player's browser keeps so it can reconnect as the same player. */
  token: string;
  joinedAt: number;
  score: number;
  connected: boolean;
  /** When they lost their connection, if they have. */
  awayAt?: number;
  userId?: string;
  left?: boolean;
  /** Their colour on a TV (rooms from before colours have none: 0). */
  color?: number;
}

interface RoomState {
  code: string;
  createdAt: number;
  phase: Phase;
  hostId: string | null;
  players: Player[];
  settings: Settings;
  /** This game's questions, by id, and which one we're on. */
  questions: string[];
  index: number;
  /** Questions asked in this room, so the next game tries others first. */
  asked: string[];
  /** This question's picks so far: player id → footballer id. */
  picks: Record<string, string>;
  /** Every question's picks, for the saved game. */
  history: Record<string, string>[];
  deadline: number | null;
  emptySince: number | null;
  startedAt?: number;
  gameId: string | null;
  /** A TV has finished this reveal's VAR check. */
  revealDone?: boolean;
  /** Set when the room opens to switch from another game: the name of that room's host, who's host here too. */
  reservedHost?: string | null;
  /** Once the host has moved the room to another game: where it went. Anyone connecting is sent there. */
  movedTo?: MovedMessage | null;
}

const EMPTY_ROOM_TTL_MS = 30 * 60 * 1000;
const UNUSED_ROOM_TTL_MS = 10 * 60 * 1000;
/** How long the host can be away (a locked phone, a blip) before someone else gets the host's controls. */
const HOST_GRACE_MS = 60 * 1000;

const question = (id: string): Question | undefined => FRIENDS_QUESTIONS.find((q) => q.id === id);

export class OffsideRoom extends DurableObject<Env> {
  private room: RoomState | null = null;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair(PING, PONG));
    ctx.blockConcurrencyWhile(async () => {
      this.room = (await ctx.storage.get<RoomState>("room")) ?? null;
    });
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    // Is there a room here to join? (The home page's Join box asks every game's rooms: findRoom in room-codes.ts.)
    if (url.pathname === "/open") return openResponse(this.room);
    if (url.pathname.endsWith("/init") && request.method === "POST") {
      // (A room that's moved to another game is free again: switching back keeps the code.)
      if (this.room && !this.room.movedTo) return new Response("taken", { status: 409 });
      this.room = {
        code: url.searchParams.get("code") ?? "",
        reservedHost: url.searchParams.get("host"),
        createdAt: Date.now(),
        phase: "lobby",
        hostId: null,
        players: [],
        settings: { questions: 5, seconds: 30 },
        questions: [],
        index: 0,
        asked: [],
        picks: {},
        history: [],
        deadline: null,
        emptySince: Date.now(),
        gameId: null,
      };
      await this.save(UNUSED_ROOM_TTL_MS);
      return new Response("ok");
    }
    if (request.headers.get("Upgrade")?.toLowerCase() !== "websocket") return new Response("Expected a WebSocket", { status: 426 });
    // The host moved the room to another game: send whoever this is there.
    if (this.room?.movedTo) return movedResponse(this.room.movedTo);
    // A TV showing the room: not a player, it just gets every update.
    if (url.searchParams.get("screen") === "1") return this.connectScreen();

    const pair = new WebSocketPair();
    const [client, server] = [pair[0], pair[1]];
    const result = this.join(
      cleanName(url.searchParams.get("name") ?? ""),
      url.searchParams.get("token") ?? "",
      request.headers.get(USER_HEADER) ?? undefined,
    );
    if ("error" in result) {
      server.accept();
      server.send(JSON.stringify({ type: "error", error: result.error } satisfies ServerMessage));
      server.close(4000, result.error);
      return new Response(null, { status: 101, webSocket: client });
    }
    const player = result.player;
    for (const ws of this.ctx.getWebSockets(player.id)) ws.close(4001, "replaced");
    this.ctx.acceptWebSocket(server, [player.id]);
    server.send(JSON.stringify({ type: "welcome", playerId: player.id, token: player.token } satisfies ServerMessage));
    await this.save();
    this.broadcast();
    return new Response(null, { status: 101, webSocket: client });
  }

  /** A TV joining the room (see /tv). */
  private async connectScreen(): Promise<Response> {
    const pair = new WebSocketPair();
    const [client, server] = [pair[0], pair[1]];
    if (!this.room) {
      server.accept();
      server.send(JSON.stringify({ type: "error", error: "no_room" } satisfies ServerMessage));
      server.close(4000, "no_room");
      return new Response(null, { status: 101, webSocket: client });
    }
    acceptScreen(this.ctx, server);
    // Everyone hears about it: phones leave the reveal to the TV.
    this.broadcast();
    await this.save(); // (To check on it now and then.)
    return new Response(null, { status: 101, webSocket: client });
  }

  /** The TVs showing the room, apart from `gone` (one that's just closed). */
  private screens(gone?: WebSocket): WebSocket[] {
    return this.ctx.getWebSockets(SCREEN).filter((ws) => ws !== gone && ws.readyState === WebSocket.OPEN);
  }

  private join(name: string, token: string, userId?: string): { player: Player } | { error: JoinError } {
    const room = this.room;
    if (!room) return { error: "no_room" };
    const returning = token ? room.players.find((p) => p.token === token) : undefined;
    if (returning) {
      returning.connected = true;
      returning.awayAt = undefined;
      returning.left = false;
      returning.userId ??= userId;
      room.emptySince = null;
      return { player: returning };
    }
    // No name picked: a default one ("Shy Yak"), which they can change in the lobby. The same browser connecting again
    // before its welcome arrived gets the one it was just given (the same-name check below takes it over).
    if (!name) {
      const mine = userId ? room.players.find((p) => p.userId === userId && p.connected && isDefaultName(p.name)) : undefined;
      name = mine?.name ?? defaultName(room.players.map((p) => p.name));
    }
    const sameName = room.players.find((p) => p.name.toLowerCase() === name.toLowerCase());
    if (sameName && ((userId && sameName.userId === userId) || !sameName.connected)) {
      // The same person again (another tab, a lost ticket), or someone who dropped out coming back: their spot back.
      sameName.connected = true;
      sameName.awayAt = undefined;
      sameName.left = false;
      sameName.userId = userId ?? sameName.userId;
      room.emptySince = null;
      return { player: sameName };
    }
    // Someone here already has that name: a default one instead ("Shy Yak"), to change in the lobby.
    if (sameName) name = defaultName(room.players.map((p) => p.name));
    if (room.players.filter((p) => !p.left).length >= MAX_PLAYERS) return { error: "room_full" };
    // Joining mid-game is fine: you start on 0 from the next question.
    const player: Player = {
      id: crypto.randomUUID(),
      name,
      token: crypto.randomUUID(),
      joinedAt: Date.now(),
      score: 0,
      connected: true,
      userId,
      color: [0, 1, 2, 3, 4, 5, 6, 7].find((c) => !room.players.some((p) => !p.left && p.color === c)) ?? 0,
    };
    room.players.push(player);
    // In a room switched from another game, that room's host is host here too, even if someone else got here first.
    if (room.reservedHost && name.toLowerCase() === room.reservedHost.toLowerCase()) {
      room.hostId = player.id;
      room.reservedHost = null;
    } else room.hostId ??= player.id;
    room.emptySince = null;
    return { player };
  }

  async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer): Promise<void> {
    const room = this.room;
    if (!room || typeof raw !== "string") return;
    const playerId = this.ctx.getTags(ws)[0];
    let msg: ClientMessage;
    try {
      msg = JSON.parse(raw) as ClientMessage;
    } catch {
      return;
    }
    // A TV says one thing: it has finished the reveal's VAR check. The host's Next waits for it.
    if (playerId === SCREEN) {
      if (msg.type !== "revealDone" || room.phase !== "reveal" || room.revealDone) return;
      room.revealDone = true;
      await this.save();
      this.broadcast();
      return;
    }
    const player = room.players.find((p) => p.id === playerId);
    if (!player) return;
    const isHost = this.effectiveHostId() === player.id;

    switch (msg.type) {
      case "settings": {
        if (!isHost || room.phase !== "lobby") return;
        // Only what changed comes (one tap, one setting), so two quick taps can't undo each other.
        const next = { ...room.settings, ...msg.settings };
        const questions = QUESTION_COUNTS.find((n) => n === next.questions);
        const seconds = ANSWER_SECONDS.find((s) => s === next.seconds);
        if (questions && seconds !== undefined) room.settings = { questions, seconds };
        break;
      }
      case "start":
      case "playAgain": {
        if (!isHost || room.phase === "question" || room.phase === "reveal") return;
        this.startGame();
        break;
      }
      case "answer": {
        if (room.phase !== "question" || (room.deadline && Date.now() > room.deadline)) return;
        const q = question(room.questions[room.index]);
        const pick = typeof msg.pick === "string" ? getPlayer(msg.pick) : undefined;
        if (!q || !pick || !knows(pick, q)) return;
        room.picks[player.id] = msg.pick;
        // Everyone still here has answered: no need to wait for the clock.
        if (this.active().every((p) => room.picks[p.id])) this.reveal();
        break;
      }
      case "next": {
        if (!isHost || room.phase !== "reveal") return;
        if (room.index + 1 < room.questions.length) this.ask(room.index + 1);
        else await this.endGame();
        break;
      }
      case "lobby": {
        if (!isHost || room.phase !== "over") return;
        room.phase = "lobby";
        room.players = room.players.filter((p) => !p.left);
        break;
      }
      case "switchGame": {
        if (!isHost || room.phase !== "lobby") return;
        const moved = await moveRoom(
          this.env,
          this.ctx,
          { game: "offside", code: room.code, host: player.name },
          msg.game,
          this.screens().length > 0,
        );
        if (!moved) return;
        room.movedTo = moved;
        await this.save();
        return;
      }
      case "rename": {
        if (room.phase !== "lobby") return;
        const name = cleanName(typeof msg.name === "string" ? msg.name : "");
        if (!name || room.players.some((p) => p.id !== player.id && p.name.toLowerCase() === name.toLowerCase())) return;
        player.name = name;
        break;
      }
      case "dropScreens":
        if (!isHost) return;
        for (const s of this.screens()) {
          s.send(JSON.stringify({ type: "error", error: "kicked" } satisfies ServerMessage));
          s.close(4002, "kicked");
        }
        break;
      case "kick": {
        if (!isHost || msg.playerId === player.id) return;
        const target = room.players.find((p) => p.id === msg.playerId);
        if (!target) return;
        for (const s of this.ctx.getWebSockets(target.id)) {
          s.send(JSON.stringify({ type: "error", error: "kicked" } satisfies ServerMessage));
          s.close(4002, "kicked");
        }
        room.players = room.players.filter((p) => p.id !== target.id);
        if (room.hostId === target.id) room.hostId = this.effectiveHostId();
        this.revealIfAllIn();
        break;
      }
      case "leave": {
        player.connected = false;
        player.left = true;
        if (room.phase === "lobby") room.players = room.players.filter((p) => p.id !== player.id);
        if (room.hostId === player.id) room.hostId = this.effectiveHostId();
        ws.close(1000, "left");
        if (!room.players.some((p) => p.connected)) room.emptySince = Date.now();
        this.revealIfAllIn();
        break;
      }
      default:
        return;
    }
    await this.save();
    this.broadcast();
  }

  async webSocketClose(ws: WebSocket): Promise<void> {
    await this.handleDisconnect(ws);
  }

  async webSocketError(ws: WebSocket): Promise<void> {
    await this.handleDisconnect(ws);
  }

  private async handleDisconnect(ws: WebSocket): Promise<void> {
    const room = this.room;
    if (!room) return;
    if (this.ctx.getTags(ws)[0] === SCREEN) {
      this.broadcast(ws);
      return;
    }
    const playerId = this.ctx.getTags(ws)[0];
    const player = room.players.find((p) => p.id === playerId);
    if (!player || this.ctx.getWebSockets(player.id).some((s) => s !== ws && s.readyState === WebSocket.OPEN)) return;
    player.connected = false;
    player.awayAt = Date.now();
    if (!room.players.some((p) => p.connected)) room.emptySince = Date.now();
    await this.save();
    this.broadcast();
  }

  /** Time's up on a question, or the room has been empty long enough to delete. */
  async alarm(): Promise<void> {
    const room = this.room;
    if (!room) return;
    if (room.phase === "question" && room.deadline && Date.now() >= room.deadline) {
      this.reveal();
      await this.save();
      this.broadcast();
      return;
    }
    // A TV that stopped pinging (switched off, say) is gone.
    if (dropSilentScreens(this.ctx)) this.broadcast();
    // A TV is showing the room (maybe one that made it, see /tv): it's kept for whoever joins, until the TV goes.
    if (room.emptySince && this.screens().length) room.emptySince = Date.now();
    if (room.emptySince && Date.now() - room.emptySince >= (room.players.length ? EMPTY_ROOM_TTL_MS : UNUSED_ROOM_TTL_MS) - 1000) {
      await this.destroy();
      return;
    }
    // The host has been away too long: someone else gets the controls.
    await this.save();
    this.broadcast();
  }

  /** The players taking part: everyone who hasn't left, and is here (someone who's away doesn't hold the others up). */
  private active(): Player[] {
    return this.room!.players.filter((p) => !p.left && p.connected);
  }

  private revealIfAllIn(): void {
    const room = this.room!;
    if (room.phase === "question" && this.active().length && this.active().every((p) => room.picks[p.id])) this.reveal();
  }

  private startGame(): void {
    const room = this.room!;
    // Questions not asked in this room yet come first, in a random order; then the rest.
    const shuffle = <T>(a: T[]) =>
      a
        .map((x) => [Math.random(), x] as const)
        .sort((x, y) => x[0] - y[0])
        .map(([, x]) => x);
    const ids = FRIENDS_QUESTIONS.map((q) => q.id);
    const fresh = shuffle(ids.filter((id) => !room.asked.includes(id)));
    const old = shuffle(ids.filter((id) => room.asked.includes(id)));
    // One question per pairing (most goals with a titles limit, or with a nation filter, say) before any pairing comes
    // back with another limit or filter.
    const pairing = (id: string) => {
      const q = question(id)!;
      const f = filterOf(q);
      // Seasons rounds are three kinds: one season, a few, and a club's era.
      const kind = f?.trait === "window" ? (f.club ? "club" : isSingleSeason(f) ? "season" : "seasons") : f?.trait;
      return `${q.most}-${kind ?? q.limited}`;
    };
    // And one kind of round (goals, Europe, transfer fees…) before any kind comes back, so goals don't take over.
    const order = [...fresh, ...old];
    const firstOf = (key: (id: string) => string, ids: string[]) => ids.filter((id, i) => ids.findIndex((o) => key(o) === key(id)) === i);
    const byPairing = firstOf(pairing, order);
    const byKind = firstOf((id) => kindOf(question(id)!), byPairing);
    const rest = [...byPairing, ...order].filter((id, i, all) => !byKind.includes(id) && all.indexOf(id) === i);
    room.questions = [...byKind, ...rest].slice(0, room.settings.questions);
    room.asked = [...room.asked.filter((id) => !room.questions.includes(id)), ...room.questions].slice(-ids.length + 1);
    room.history = [];
    room.gameId = null;
    room.players = room.players.filter((p) => !p.left);
    for (const p of room.players) p.score = 0;
    room.startedAt = Date.now();
    this.ask(0);
  }

  private ask(index: number): void {
    const room = this.room!;
    room.index = index;
    room.picks = {};
    room.phase = "question";
    // No limit: the round waits until everyone's answered (or left).
    room.deadline = room.settings.seconds ? Date.now() + room.settings.seconds * 1000 : null;
  }

  /** Everyone's in, or time's up: score this question's picks and show them. */
  private reveal(): void {
    const room = this.room!;
    const q = question(room.questions[room.index]);
    room.phase = "reveal";
    room.deadline = null;
    room.revealDone = false;
    room.history[room.index] = { ...room.picks };
    if (!q) return;
    for (const p of room.players) {
      const pick = room.picks[p.id] ? getPlayer(room.picks[p.id]) : undefined;
      if (pick) p.score += pickPoints(pick, q);
    }
  }

  private async endGame(): Promise<void> {
    const room = this.room!;
    room.phase = "over";
    room.deadline = null;
    const players = room.players.filter((p) => !p.left && (p.score > 0 || p.connected));
    // One row per user: two players in the same browser (two tabs) share one, so only the first is saved.
    const seen = new Set<string>();
    const saved = players.filter((p) => p.userId && !seen.has(p.userId) && seen.add(p.userId));
    // A game played alone isn't kept: it isn't in anyone's recent games or stats.
    if (saved.length < 2) return;
    // Each question's picks, by the player's name (that's how the results page shows them).
    const names = new Map(room.players.map((p) => [p.id, p.name]));
    try {
      room.gameId = await announceSaved(this.env, this.ctx.getWebSockets(), (env) =>
        saveGameSummary(env, {
          gameType: GAME,
          settings: {
            mode: "friends",
            seconds: room.settings.seconds,
            questions: room.questions.map((id, i) => ({
              id,
              picks: Object.fromEntries(Object.entries(room.history[i] ?? {}).map(([pid, pick]) => [names.get(pid) ?? "Someone", pick])),
            })),
          },
          startedAt: room.startedAt ?? Date.now(),
          finishedAt: Date.now(),
          players: saved.map((p) => ({ userId: p.userId!, name: p.name, score: p.score })),
        }),
      );
    } catch (err) {
      console.error("Couldn't save an Offside game", err);
    }
  }

  /**
   * The host, unless they've left or been away more than HOST_GRACE_MS: then the longest-standing connected player.
   * The host gets their controls back when they return.
   */
  private effectiveHostId(): string | null {
    const room = this.room!;
    const host = room.players.find((p) => p.id === room.hostId);
    if (host && !host.left && (host.connected || Date.now() - (host.awayAt ?? 0) < HOST_GRACE_MS)) return host.id;
    const stand = room.players.filter((p) => p.connected).sort((a, b) => a.joinedAt - b.joinedAt)[0];
    return stand?.id ?? room.hostId;
  }

  private async destroy(): Promise<void> {
    this.room = null;
    await this.ctx.storage.deleteAlarm();
    await this.ctx.storage.deleteAll();
  }

  private async save(extraTtl?: number): Promise<void> {
    const room = this.room;
    if (!room) return;
    await this.ctx.storage.put("room", room);
    const times: number[] = [];
    if (room.phase === "question" && room.deadline) times.push(room.deadline);
    const host = room.players.find((p) => p.id === room.hostId);
    if (host && !host.connected && host.awayAt && Date.now() - host.awayAt < HOST_GRACE_MS) times.push(host.awayAt + HOST_GRACE_MS);
    if (room.emptySince) times.push(room.emptySince + (extraTtl ?? (room.players.length ? EMPTY_ROOM_TTL_MS : UNUSED_ROOM_TTL_MS)));
    if (this.screens().length) times.push(nextScreenCheck());
    if (times.length) await this.ctx.storage.setAlarm(Math.min(...times));
    else await this.ctx.storage.deleteAlarm();
  }

  /** Everyone's view of the room: each player as themselves, each TV as nobody (`you` is empty). */
  private broadcast(gone?: WebSocket): void {
    const room = this.room;
    if (!room) return;
    const view = this.view(gone);
    for (const ws of this.ctx.getWebSockets()) {
      if (ws === gone) continue;
      const tag = this.ctx.getTags(ws)[0];
      const playerId = tag === SCREEN ? "" : tag;
      if (playerId && !room.players.some((p) => p.id === playerId)) continue;
      try {
        ws.send(JSON.stringify({ type: "state", room: view, you: playerId, now: Date.now() } satisfies ServerMessage));
      } catch {
        // Closing; its close handler tidies up.
      }
    }
  }

  private view(gone?: WebSocket): RoomView {
    const room = this.room!;
    const hostId = this.effectiveHostId();
    const inGame = room.phase !== "lobby";
    // At the end, the last question's reveal stays on show under the standings.
    const showing = room.phase === "reveal" || room.phase === "over";
    const q = inGame ? question(room.questions[room.index]) : undefined;
    const picks = room.phase === "over" ? (room.history[room.index] ?? {}) : room.picks;
    const shown = (id: string) => {
      const p = getPlayer(id);
      return p && q ? { id: p.id, name: p.name, most: statOf(p, q), ...(q.limited ? { limited: p[q.limited] } : {}) } : null;
    };
    const answers: Answer[] =
      showing && q
        ? room.players
            .filter((p) => !p.left)
            .map((p) => {
              const player = picks[p.id] ? getPlayer(picks[p.id]) : undefined;
              return { playerId: p.id, pick: player ? shown(player.id) : null, points: player ? pickPoints(player, q) : 0 };
            })
            .sort((a, b) => b.points - a.points)
        : [];
    return {
      code: room.code,
      phase: room.phase,
      settings: room.settings,
      players: room.players
        .filter((p) => !p.left)
        .map((p) => ({
          id: p.id,
          name: p.name,
          isHost: p.id === hostId,
          connected: p.connected,
          score: p.score,
          answered: room.phase === "question" && !!room.picks[p.id],
          color: p.color ?? 0,
        })),
      index: room.index,
      count: inGame ? room.questions.length : room.settings.questions,
      question: q ? roundOf(q) : null,
      deadline: room.phase === "question" ? room.deadline : null,
      answers,
      best: showing && q ? shown(q.best[0]) : null,
      gameId: room.phase === "over" ? room.gameId : null,
      screens: this.screens(gone).length,
      revealDone: room.phase === "reveal" && !!room.revealDone,
    };
  }
}
