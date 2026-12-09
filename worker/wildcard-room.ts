// One Wildcard room (with friends). Each room code maps to one instance of this Durable Object, which holds the room's
// state and every player's WebSocket. Like the other rooms it uses WebSocket hibernation: state is saved to storage and
// reloaded when the room wakes, so an idle room costs nothing.
//
// The rules: a category a round ("Bird of prey"), picked by the Daily's five slots in turn (roomCategories). Everyone
// names one animal; each phone judges its own answers (the animal list is only in the browser) and sends the first that
// counts, with its points. Answers stay hidden (only who has answered shows) until everyone's in or time's up. Then the
// reveal: the cards flip, lowest points first, on every phone or on the TV, and the standings. The host moves on; after
// the last round, the final standings, which are saved.
import { DurableObject } from "cloudflare:workers";
import {
  PING,
  PONG,
  cleanName,
  type Answer,
  type BestAnswer,
  type ClientMessage,
  type JoinError,
  type Phase,
  type RoomView,
  type ServerMessage,
  type Settings,
} from "../src/games/wildcard/protocol";
import { ANSWER_POINTS, ANSWER_SECONDS, GAME, isSuit, MAX_PLAYERS, ROUND_COUNTS } from "../src/games/wildcard/settings";
import { CATEGORIES, getCategory, roomCategories } from "../src/games/wildcard/categories";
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
  color: number;
  /** The categories their browser says they've played lately, oldest first (SEEN_MAX at most). */
  seen?: string[];
}

/** An answer as kept: the animal and its points (whose it is is the key it's kept under). */
type Kept = Omit<Answer, "playerId">;

interface RoomState {
  code: string;
  createdAt: number;
  phase: Phase;
  hostId: string | null;
  players: Player[];
  settings: Settings;
  /** This game's categories, by id, and which round we're on. */
  categories: string[];
  index: number;
  /** Categories asked in this room, oldest first, so the next game tries others first. */
  asked: string[];
  /** This round's answers so far: player id → answer. */
  answers: Record<string, Kept>;
  /** Every round's answers, for the final screen and the saved game. */
  history: Record<string, Kept>[];
  deadline: number | null;
  emptySince: number | null;
  startedAt?: number;
  gameId: string | null;
  revealSkipped?: boolean;
  revealFast: boolean;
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
/** How many of a player's recently played categories the room keeps. */
const SEEN_MAX = 120;
/** Names as long as an animal's can get (a few have long English names). */
const NAME_MAX = 120;

export class WildcardRoom extends DurableObject<Env> {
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
        settings: { rounds: 5, seconds: 45 },
        categories: [],
        index: 0,
        asked: [],
        answers: {},
        history: [],
        revealFast: false,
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
    // A TV says one thing: it has finished playing the reveal. Phones waiting for it show the standings.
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
        const rounds = ROUND_COUNTS.find((n) => n === next.rounds);
        const seconds = ANSWER_SECONDS.find((s) => s === next.seconds);
        if (rounds && seconds !== undefined) room.settings = { rounds, seconds };
        break;
      }
      case "seen": {
        if (!Array.isArray(msg.ids)) return;
        player.seen = msg.ids.filter((id): id is string => typeof id === "string" && !!getCategory(id)).slice(-SEEN_MAX);
        // (Nothing anyone sees changes.)
        await this.save();
        return;
      }
      case "start":
      case "playAgain": {
        if (!isHost || room.phase === "round" || room.phase === "reveal") return;
        this.startGame();
        break;
      }
      case "answer": {
        // The first answer that counts is locked in: it can't be changed.
        if (room.phase !== "round" || room.answers[player.id] || (room.deadline && Date.now() > room.deadline)) return;
        const { animal, name, points, suit } = msg;
        if (!Number.isInteger(animal) || animal <= 0 || animal >= 1e10) return;
        if (typeof name !== "string" || !name.trim() || name.length > NAME_MAX) return;
        if (!Number.isInteger(points) || points <= 0 || !ANSWER_POINTS.includes(points)) return;
        room.answers[player.id] = { animal, name: name.trim(), points, ...(isSuit(suit) ? { suit } : {}) };
        this.revealIfAllIn();
        break;
      }
      case "next": {
        if (!isHost || room.phase !== "reveal") return;
        if (room.index + 1 < room.categories.length) this.ask(room.index + 1);
        else await this.endGame();
        break;
      }
      case "skipReveal": {
        if (!isHost || room.phase !== "reveal") return;
        room.revealSkipped = true;
        break;
      }
      case "revealSpeed": {
        if (!isHost || typeof msg.fast !== "boolean") return;
        room.revealFast = msg.fast;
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
          { game: "wildcard", code: room.code, host: player.name },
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
    if (room.phase === "round" && room.deadline && Date.now() >= room.deadline) {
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
    if (room.phase === "round" && this.active().length && this.active().every((p) => room.answers[p.id])) this.reveal();
  }

  private startGame(): void {
    const room = this.room!;
    room.categories = roomCategories(room.settings.rounds, this.recentlyAsked());
    // Remembered for later games here, as many as there are categories (older ones drop off).
    room.asked = [...room.asked.filter((id) => !room.categories.includes(id)), ...room.categories].slice(-CATEGORIES.length);
    room.history = [];
    room.gameId = null;
    room.players = room.players.filter((p) => !p.left);
    for (const p of room.players) p.score = 0;
    room.startedAt = Date.now();
    this.ask(0);
  }

  /**
   * The categories asked in this room and the ones its players have played elsewhere lately, oldest first: each as
   * recent as it is in whichever list has it nearest the end.
   */
  private recentlyAsked(): string[] {
    const room = this.room!;
    const ago = new Map<string, number>();
    for (const list of [room.asked, ...this.active().map((p) => p.seen ?? [])])
      list.forEach((id, i) => ago.set(id, Math.min(list.length - 1 - i, ago.get(id) ?? Infinity)));
    return [...ago].sort((a, b) => b[1] - a[1]).map(([id]) => id);
  }

  private ask(index: number): void {
    const room = this.room!;
    room.index = index;
    room.answers = {};
    room.phase = "round";
    // No limit: the round waits until everyone's answered (or left).
    room.deadline = room.settings.seconds ? Date.now() + room.settings.seconds * 1000 : null;
  }

  /** Everyone's in, or time's up: add up the round and show it. */
  private reveal(): void {
    const room = this.room!;
    room.phase = "reveal";
    room.deadline = null;
    room.revealDone = false;
    room.revealSkipped = false;
    room.history[room.index] = { ...room.answers };
    for (const p of room.players) p.score += room.answers[p.id]?.points ?? 0;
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
    // Each round's answers, by the player's name (that's how the results page shows them).
    const names = new Map(room.players.map((p) => [p.id, p.name]));
    try {
      room.gameId = await announceSaved(this.env, this.ctx.getWebSockets(), (env) =>
        saveGameSummary(env, {
          gameType: GAME,
          settings: {
            mode: "friends",
            seconds: room.settings.seconds,
            rounds: room.categories.map((category, i) => ({
              category,
              answers: Object.fromEntries(Object.entries(room.history[i] ?? {}).map(([pid, a]) => [names.get(pid) ?? "Someone", a])),
            })),
          },
          startedAt: room.startedAt ?? Date.now(),
          finishedAt: Date.now(),
          players: saved.map((p) => ({ userId: p.userId!, name: p.name, score: p.score })),
        }),
      );
    } catch (err) {
      console.error("Couldn't save a Wildcard game", err);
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
    if (room.phase === "round" && room.deadline) times.push(room.deadline);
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
    // At the end, the last round's answers stay (the final screen doesn't show them, but a TV's reveal might be on).
    const showing = room.phase === "reveal" || room.phase === "over";
    const shown = room.phase === "over" ? (room.history[room.index] ?? {}) : room.answers;
    const players = room.players.filter((p) => !p.left);
    const answers: Answer[] = showing
      ? players.map((p) => ({ playerId: p.id, ...(shown[p.id] ?? { animal: null, name: null, points: 0 }) }))
      : [];
    // The game's best answers: the most points, earliest first.
    const best: BestAnswer[] =
      room.phase === "over"
        ? room.history
            .flatMap((round, i) =>
              Object.entries(round ?? {})
                .filter(([pid, a]) => a.points > 0 && players.some((p) => p.id === pid))
                .map(([playerId, a]) => ({ playerId, ...a, category: room.categories[i], round: i })),
            )
            .sort((a, b) => b.points - a.points || a.round - b.round)
            .slice(0, 3)
            .map(({ round: _round, ...a }) => a)
        : [];
    return {
      code: room.code,
      phase: room.phase,
      settings: room.settings,
      players: players.map((p) => ({
        id: p.id,
        name: p.name,
        isHost: p.id === hostId,
        connected: p.connected,
        score: p.score,
        answered: room.phase === "round" && !!room.answers[p.id],
        color: p.color,
      })),
      index: room.index,
      count: inGame ? room.categories.length : room.settings.rounds,
      category: inGame ? (room.categories[room.index] ?? null) : null,
      deadline: room.phase === "round" ? room.deadline : null,
      answers,
      best,
      gameId: room.phase === "over" ? room.gameId : null,
      screens: this.screens(gone).length,
      revealSkipped: room.phase === "reveal" && !!room.revealSkipped,
      revealFast: room.revealFast,
      revealDone: room.phase === "reveal" && !!room.revealDone,
    };
  }
}
