// One Ballpark multiplayer room. Each room code maps to one instance of this Durable Object, which holds the
// room's state and every player's WebSocket. It uses WebSocket hibernation, so an idle room costs nothing:
// all state is saved to storage and reloaded when the room wakes up.
// A room can also be one person's play of one day's Daily (`daily`): one player, the day's questions, 30 seconds
// each, kept until it's finished and saved.
import { DurableObject } from "cloudflare:workers";
import { pickQuestionIds, resolveQuestion } from "../src/games/ballpark/generated";
import { PICKERS } from "../src/games/ballpark/pickers";
import { hasScales, scoreGuess } from "../src/games/ballpark/scoring";
import {
  MAX_PLAYERS,
  ROUND_OPTIONS,
  TIMER_OPTIONS,
  cleanName,
  type ClientMessage,
  type JoinError,
  type Phase,
  type Reveal,
  type RoomView,
  type RoundResult,
  type ServerMessage,
  type Settings,
  PING,
  PONG,
} from "../src/games/ballpark/protocol";
import type { Env } from "./env";
import { defaultName, isDefaultName } from "../src/lib/rooms/names";
import { moveRoom, movedResponse, openResponse } from "./room-codes";
import type { MovedMessage } from "../src/lib/rooms/switch";
import { saveBallparkGame } from "./history";
import { finishPlayStatements, startPlay, startPlayStatement } from "./daily";
import { DAILY_GAME, DAILY_TIMER, dailyQuestions } from "../src/games/ballpark/dailySettings";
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
  /** Their user in the database (from their session cookie), so the game can be saved to their history. */
  userId?: string;
  /** Left mid-game with Leave room: kept (with their points) so they can come back, but not counted. */
  left?: boolean;
  /** Their colour on a TV (rooms from before colours have none: 0). */
  color?: number;
}

/** One played question, kept until the game ends so it can be saved. */
interface RoundRecord {
  questionId: string;
  prompt: string;
  unit: string;
  answer: number;
  results: RoundResult[];
}

interface RoomState {
  code: string;
  createdAt: number;
  phase: Phase;
  hostId: string | null;
  players: Player[];
  settings: Settings;
  questionIds: string[];
  round: number;
  deadline: number | null;
  /** Guesses for the current question, by player id. */
  guesses: Record<string, number>;
  /** What each player picked for the current question (pick questions only), by player id. */
  picks?: Record<string, string>;
  reveal: Reveal | null;
  /** When the last player disconnected; the room is deleted after it's been empty for a while. */
  emptySince: number | null;
  /** When the current game started, every question played so far, and the saved game's id once it ends. */
  startedAt?: number;
  history?: RoundRecord[];
  gameId?: string | null;
  /**
   * Set for a Daily: a one-player room for one person's play of one day, kept until they finish (it's never
   * deleted before it's saved). Its questions are the day's, set when the room is made.
   */
  daily?: { day: string; number: number; userId: string };
  /** Set when the room opens to switch from another game: the name of that room's host, who's host here too. */
  reservedHost?: string | null;
  /** Once the host has moved the room to another game: where it went. Anyone connecting is sent there. */
  movedTo?: MovedMessage | null;
}

/** An empty room is deleted after this long. */
const EMPTY_ROOM_TTL_MS = 30 * 60 * 1000;
/** A room that was created but never joined is deleted after this long. */
const UNUSED_ROOM_TTL_MS = 10 * 60 * 1000;
/** How long the host can be away (a locked phone, a blip) before someone else gets the host's controls. */
const HOST_GRACE_MS = 60 * 1000;

export class BallparkRoom extends DurableObject<Env> {
  private room: RoomState | null = null;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    // Browsers send "ping" every so often to check their connection is still alive. Cloudflare answers
    // "pong" by itself, without waking the room up (or billing for it).
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair(PING, PONG));
    ctx.blockConcurrencyWhile(async () => {
      this.room = (await ctx.storage.get<RoomState>("room")) ?? null;
    });
  }

  // ── HTTP: create the room, or upgrade to a WebSocket to join it ───────────
  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    // Is there a room here to join? (The home page's Join box asks every game's rooms: findRoom in room-codes.ts.)
    if (url.pathname === "/open") return openResponse(this.room);
    if (url.pathname.endsWith("/init") && request.method === "POST") {
      // (A room that's moved to another game is free again: switching back keeps the code.)
      if (this.room && !this.room.movedTo) return new Response("taken", { status: 409 });
      const code = url.searchParams.get("code") ?? "";
      this.room = {
        code,
        reservedHost: url.searchParams.get("host"),
        createdAt: Date.now(),
        phase: "lobby",
        hostId: null,
        players: [],
        settings: { rounds: 10, timer: 30 },
        questionIds: [],
        round: 0,
        deadline: null,
        guesses: {},
        reveal: null,
        emptySince: Date.now(),
      };
      await this.save(UNUSED_ROOM_TTL_MS);
      return new Response("ok");
    }

    if (request.headers.get("Upgrade")?.toLowerCase() !== "websocket") {
      return new Response("Expected a WebSocket", { status: 426 });
    }
    // The host moved the room to another game: send whoever this is there.
    if (this.room?.movedTo) return movedResponse(this.room.movedTo);
    // A TV showing the room: not a player, it just gets every update.
    if (url.searchParams.get("screen") === "1" && !url.pathname.endsWith("/daily")) return this.connectScreen();

    const pair = new WebSocketPair();
    const [client, server] = [pair[0], pair[1]];
    const name = cleanName(url.searchParams.get("name") ?? "");
    const token = url.searchParams.get("token") ?? "";
    const userId = request.headers.get(USER_HEADER) ?? undefined;
    // A Daily (only the Worker can send these parameters; see index.ts). The first visit sets up the room.
    const result = url.pathname.endsWith("/daily") ? await this.joinDaily(url, name, userId) : this.join(name, token, userId);

    if ("error" in result) {
      // Accept, explain, and close: a browser can't read the reason from a refused WebSocket handshake.
      server.accept();
      server.send(JSON.stringify({ type: "error", error: result.error } satisfies ServerMessage));
      server.close(4000, result.error);
      return new Response(null, { status: 101, webSocket: client });
    }

    const player = result.player;
    // A reconnect replaces the player's old connection.
    for (const ws of this.ctx.getWebSockets(player.id)) ws.close(4001, "replaced");
    this.ctx.acceptWebSocket(server, [player.id]);
    server.send(JSON.stringify({ type: "welcome", playerId: player.id, token: player.token } satisfies ServerMessage));
    await this.save();
    this.broadcast();
    return new Response(null, { status: 101, webSocket: client });
  }

  /** A TV joining the room (see /tv). Not a Daily: that's one person's own game. */
  private async connectScreen(): Promise<Response> {
    const pair = new WebSocketPair();
    const [client, server] = [pair[0], pair[1]];
    if (!this.room || this.room.daily) {
      server.accept();
      server.send(JSON.stringify({ type: "error", error: "no_room" } satisfies ServerMessage));
      server.close(4000, "no_room");
      return new Response(null, { status: 101, webSocket: client });
    }
    acceptScreen(this.ctx, server);
    // Everyone hears about it: phones leave the room's sounds to the TV.
    this.broadcast();
    await this.save(); // (To check on it now and then.)
    return new Response(null, { status: 101, webSocket: client });
  }

  /** The TVs showing the room, apart from `gone` (one that's just closed). */
  private screens(gone?: WebSocket): WebSocket[] {
    return this.ctx.getWebSockets(SCREEN).filter((ws) => ws !== gone && ws.readyState === WebSocket.OPEN);
  }

  /** Join (or, the first time, set up and start) a Daily: a room only its owner can play. */
  private async joinDaily(url: URL, name: string, userId?: string): Promise<{ player: Player } | { error: JoinError }> {
    if (!userId) return { error: "no_room" };
    const day = url.searchParams.get("day") ?? "";
    const questionIds = (JSON.parse(url.searchParams.get("ids") ?? "[]") as string[]).slice(0, dailyQuestions(day));
    // The day was picked again since this room was set up (by hand, in the database): its old game is void, start over.
    if (this.room?.daily && !questionIds.every((id, i) => this.room!.questionIds[i] === id)) await this.destroy();
    if (!this.room) {
      if (!day || !questionIds.length || !questionIds.every((id) => resolveQuestion(id))) return { error: "no_room" };
      this.room = {
        code: "DAY",
        createdAt: Date.now(),
        phase: "lobby",
        hostId: null,
        players: [],
        settings: { rounds: questionIds.length === 10 ? 10 : 5, timer: DAILY_TIMER },
        questionIds,
        round: 0,
        deadline: null,
        guesses: {},
        reveal: null,
        emptySince: null,
        daily: { day, number: Number(url.searchParams.get("number")) || 0, userId },
      };
    }
    const room: RoomState = this.room;
    if (room.daily?.userId !== userId) return { error: "no_room" };
    const owner = room.players[0];
    if (owner) return this.join(name, owner.token, userId);
    // First visit: the one player, and straight into the first question.
    const player: Player = {
      id: crypto.randomUUID(),
      name: name || "You",
      token: crypto.randomUUID(),
      joinedAt: Date.now(),
      score: 0,
      connected: true,
      userId,
    };
    room.players.push(player);
    room.hostId = player.id;
    this.startGame();
    // Not waited on: the main database may be far away. Saving the finish records the start too, if it's missing.
    this.ctx.waitUntil(
      startPlay(this.env, DAILY_GAME, room.daily.day, userId).catch((err) => console.error("Couldn't record the start of a Daily", err)),
    );
    return { player };
  }

  private join(name: string, token: string, userId?: string): { player: Player } | { error: JoinError } {
    const room = this.room;
    if (!room) return { error: "no_room" };

    // Reconnecting with the secret token: welcome back, whatever phase the game is in.
    const returning = token ? room.players.find((p) => p.token === token) : undefined;
    if (returning) {
      returning.connected = true;
      returning.awayAt = undefined;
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
    // The same browser (same session) joining again under its own name, without its secret token: a second
    // connection made before the first one's welcome arrived (React does this in development), a cleared ticket,
    // or another tab. It's the same person, so take over their spot instead of calling the name taken.
    if (sameName && userId && sameName.userId === userId) {
      sameName.connected = true;
      sameName.awayAt = undefined;
      room.emptySince = null;
      return { player: sameName };
    }
    if (sameName) {
      // Someone who left (or dropped out) coming back under the same name, maybe on another device: they get
      // their spot back, points and all.
      if (!sameName.connected) {
        sameName.connected = true;
        sameName.awayAt = undefined;
        sameName.left = false;
        sameName.token = crypto.randomUUID();
        sameName.userId = userId ?? sameName.userId;
        room.emptySince = null;
        return { player: sameName };
      }
      // Someone here already has that name: a default one instead ("Shy Yak"), to change in the lobby.
      name = defaultName(room.players.map((p) => p.name));
    }
    // Anyone with the code can join mid-game and play from the current question. Players who left mid-game
    // don't take up a place.
    if (room.players.filter((p) => !p.left).length >= MAX_PLAYERS) return { error: "room_full" };

    const player: Player = {
      id: crypto.randomUUID(),
      name,
      token: crypto.randomUUID(),
      joinedAt: Date.now(),
      score: 0,
      connected: true,
      userId,
      color: [0, 1, 2, 3, 4, 5, 6, 7].find((c) => !room.players.some((p) => p.color === c)) ?? 0,
    };
    room.players.push(player);
    room.emptySince = null;
    // In a room switched from another game, that room's host is host here too, even if someone else got here first.
    if (room.reservedHost && name.toLowerCase() === room.reservedHost.toLowerCase()) {
      room.hostId = player.id;
      room.reservedHost = null;
    } else if (!room.hostId) room.hostId = player.id;
    return { player };
  }

  // ── WebSocket events ─────────────────────────────────────────────────────
  async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer): Promise<void> {
    const room = this.room;
    const playerId = this.ctx.getTags(ws)[0];
    const player = room?.players.find((p) => p.id === playerId);
    if (!room || !player) return;

    let msg: ClientMessage;
    try {
      msg = JSON.parse(typeof raw === "string" ? raw : new TextDecoder().decode(raw)) as ClientMessage;
    } catch {
      return;
    }
    const isHost = this.effectiveHostId() === player.id;

    switch (msg.type) {
      case "settings":
        if (!isHost || room.phase !== "lobby" || room.daily) return;
        {
          // Only what changed comes (one tap, one setting), so two quick taps can't undo each other.
          const s = { ...room.settings, ...msg.settings };
          if (!ROUND_OPTIONS.includes(s.rounds) || !TIMER_OPTIONS.includes(s.timer)) return;
          room.settings = { rounds: s.rounds, timer: s.timer };
        }
        break;

      case "start":
        if (!isHost || (room.phase !== "lobby" && room.phase !== "finished") || room.daily) return;
        this.startGame();
        break;

      case "guess": {
        if (room.phase !== "question") return;
        const q = resolveQuestion(room.questionIds[room.round]);
        if (!q) return;
        if (q.pick) {
          // The server works out the number from the pick, so nobody can send a made-up one.
          const id = "pick" in msg ? String(msg.pick) : "";
          const value = PICKERS[q.pick].value(id, q.answer);
          if (value == null) return;
          room.guesses[player.id] = value;
          (room.picks ??= {})[player.id] = id;
        } else {
          const value = "value" in msg ? Number(msg.value) : NaN;
          if (!Number.isFinite(value) || value < 0) return;
          room.guesses[player.id] = value;
        }
        if (this.everyoneAnswered()) this.revealAnswer();
        break;
      }

      case "next":
        if (!isHost || room.phase !== "reveal") return;
        if (room.round + 1 < room.questionIds.length) {
          room.round += 1;
          this.startQuestion();
        } else {
          room.phase = "finished";
          room.deadline = null;
          await this.saveGame();
        }
        break;

      case "playAgain":
        if (!isHost || room.phase !== "finished" || room.daily) return;
        // Back to the lobby with everyone still here.
        room.players = room.players.filter((p) => p.connected);
        for (const p of room.players) p.score = 0;
        room.phase = "lobby";
        room.reveal = null;
        room.questionIds = [];
        room.round = 0;
        room.history = [];
        room.gameId = null;
        break;

      case "switchGame": {
        if (!isHost || room.phase !== "lobby" || room.daily) return;
        const moved = await moveRoom(
          this.env,
          this.ctx,
          { game: "ballpark", code: room.code, host: player.name },
          msg.game,
          this.screens().length > 0,
        );
        if (!moved) return;
        room.movedTo = moved;
        await this.save();
        return;
      }
      case "dropScreens":
        if (!isHost) return;
        for (const s of this.screens()) {
          s.send(JSON.stringify({ type: "error", error: "kicked" } satisfies ServerMessage));
          s.close(4002, "kicked");
        }
        break;

      case "rename": {
        if (room.phase !== "lobby" || room.daily) return;
        const name = cleanName(typeof msg.name === "string" ? msg.name : "");
        if (!name || room.players.some((p) => p.id !== player.id && p.name.toLowerCase() === name.toLowerCase())) return;
        player.name = name;
        break;
      }
      case "kick": {
        if (!isHost || msg.playerId === player.id || room.daily) return;
        const target = room.players.find((p) => p.id === msg.playerId);
        if (!target) return;
        this.removePlayer(target.id);
        for (const s of this.ctx.getWebSockets(target.id)) {
          s.send(JSON.stringify({ type: "error", error: "kicked" } satisfies ServerMessage));
          s.close(4002, "kicked");
        }
        break;
      }

      case "leave":
        if (room.daily) {
          // A Daily waits for you. The question you walked out on keeps its clock, so it scores 0 if it runs out.
          this.pauseDaily(player);
          await this.save();
          ws.close(1000, "left");
          return;
        }
        if (room.phase === "lobby") {
          this.removePlayer(player.id);
        } else {
          // Mid-game, keep their points in case they come back (see join).
          player.left = true;
          player.connected = false;
          if (room.phase === "question" && this.everyoneAnswered()) this.revealAnswer();
          if (!room.players.some((p) => p.connected)) room.emptySince = Date.now();
        }
        ws.close(1000, "left");
        // The last one out: there's nothing to come back to, so delete the room now instead of letting it expire.
        // (A dropped connection still keeps the room for a while, in case they're only refreshing. So does a TV.)
        if (!room.players.some((p) => p.connected) && !this.screens().length) {
          await this.destroy();
          return;
        }
        break;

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
    if (this.ctx.getTags(ws)[0] === SCREEN) {
      this.broadcast(ws);
      return;
    }
    const room = this.room;
    const playerId = this.ctx.getTags(ws)[0];
    const player = room?.players.find((p) => p.id === playerId);
    if (!room || !player) return;
    // Still connected through another tab or a newer connection?
    const stillOpen = this.ctx.getWebSockets(player.id).some((s) => s !== ws && s.readyState === WebSocket.OPEN);
    if (stillOpen) return;

    if (room.daily) {
      this.pauseDaily(player);
      await this.save();
      return;
    }

    // Keep their spot (and score) so they can reconnect. While the host is away (past HOST_GRACE_MS), the longest-standing
    // connected player acts as host; the host gets their controls back when they return.
    // Don't end the question just because someone dropped (they may be refreshing); the host can reveal
    // early, and a timer ends it anyway.
    player.connected = false;
    player.awayAt = Date.now();
    if (!room.players.some((p) => p.connected)) room.emptySince = Date.now();
    await this.save();
    this.broadcast();
  }

  /**
   * A Daily's player is gone. The question they were on keeps its clock: if it runs out, it scores 0 (see alarm), and
   * then the game waits at the answer until they come back.
   */
  private pauseDaily(player: Player): void {
    player.connected = false;
    this.room!.emptySince = Date.now();
  }

  // ── Timer and cleanup ────────────────────────────────────────────────────
  async alarm(): Promise<void> {
    const room = this.room;
    if (!room) return;
    // A TV that stopped pinging (switched off, say) is gone.
    if (dropSilentScreens(this.ctx)) this.broadcast();
    const now = Date.now();
    // A TV is showing the room (maybe one that made it, see /tv): it's kept for whoever joins, until the TV goes.
    if (room.emptySince && this.screens().length) room.emptySince = now;
    // A Daily is only deleted once it's finished and saved (the results then come from the database).
    if (room.emptySince && !room.players.some((p) => p.connected) && (!room.daily || room.gameId)) {
      const ttl = room.players.length ? EMPTY_ROOM_TTL_MS : UNUSED_ROOM_TTL_MS;
      if (now - room.emptySince >= ttl) {
        await this.destroy();
        return;
      }
    }
    if (room.phase === "question" && room.deadline && now >= room.deadline - 50) {
      this.revealAnswer();
      this.broadcast();
    }
    await this.save(); // Also wakes when the host has been away too long: someone else gets the controls.
    this.broadcast();
  }

  // ── Game flow ────────────────────────────────────────────────────────────
  private startGame(): void {
    const room = this.room!;
    // Anyone who dropped out of the lobby doesn't take part.
    room.players = room.players.filter((p) => p.connected);
    // A Daily's questions are the day's, set when the room was made.
    if (!room.daily) room.questionIds = pickQuestionIds(room.settings.rounds);
    room.round = 0;
    room.startedAt = Date.now();
    room.history = [];
    room.gameId = null;
    for (const p of room.players) p.score = 0;
    this.startQuestion();
  }

  private startQuestion(): void {
    const room = this.room!;
    room.phase = "question";
    room.guesses = {};
    room.picks = {};
    room.reveal = null;
    room.deadline = room.settings.timer ? Date.now() + room.settings.timer * 1000 : null;
  }

  private everyoneAnswered(): boolean {
    const room = this.room!;
    const active = room.players.filter((p) => p.connected);
    return active.length > 0 && active.every((p) => p.id in room.guesses);
  }

  private revealAnswer(): void {
    const room = this.room!;
    const q = resolveQuestion(room.questionIds[room.round]);
    if (!q) return;
    const results: RoundResult[] = room.players.map((p) => {
      const guess = p.id in room.guesses ? room.guesses[p.id] : null;
      const points = guess == null ? 0 : scoreGuess(guess, q.answer, q.unit, q.spread);
      p.score += points;
      const pick = room.picks?.[p.id];
      return pick ? { playerId: p.id, guess, pick, points } : { playerId: p.id, guess, points };
    });
    (room.history ??= []).push({ questionId: q.id, prompt: q.prompt, unit: q.unit, answer: q.answer, results });
    room.reveal = {
      answer: q.answer,
      answerText: q.answerText,
      explanation: q.explanation,
      kind: q.kind,
      source: q.source,
      results,
    };
    room.phase = "reveal";
    room.deadline = null;
  }

  private removePlayer(id: string): void {
    const room = this.room!;
    room.players = room.players.filter((p) => p.id !== id);
    delete room.guesses[id];
    if (room.picks) delete room.picks[id];
    if (room.hostId === id) {
      room.hostId = room.players.slice().sort((a, b) => a.joinedAt - b.joinedAt)[0]?.id ?? null;
    }
    if (room.phase === "question" && this.everyoneAnswered()) this.revealAnswer();
    if (!room.players.some((p) => p.connected)) room.emptySince = Date.now();
  }

  /**
   * Save the finished game to the database, so it shows up in each player's history. Players are saved by
   * their user (from their session cookie). If the same browser joined twice, under two names, only the first
   * is saved, since a user can only appear once per game. A failed save is logged and doesn't stop the game.
   */
  private async saveGame(): Promise<void> {
    const room = this.room!;
    if (room.gameId || !room.history?.length) return;
    const seen = new Set<string>();
    const players = room.players.filter((p) => p.userId && !seen.has(p.userId) && seen.add(p.userId));
    if (!players.length) return;
    if (room.daily) {
      await this.saveDaily(players[0]);
      return;
    }
    // A game played alone isn't kept: it isn't in anyone's recent games or stats.
    if (players.length < 2) return;
    const userOf = new Map(players.map((p) => [p.id, p.userId!]));
    const history = room.history;
    try {
      room.gameId = await announceSaved(this.env, this.ctx.getWebSockets(), (env) =>
        saveBallparkGame(env, {
          settings: room.settings,
          startedAt: room.startedAt ?? Date.now(),
          finishedAt: Date.now(),
          players: players.map((p) => ({ userId: p.userId!, name: p.name, score: p.score })),
          questions: history.map((r) => ({
            questionId: r.questionId,
            prompt: r.prompt,
            unit: r.unit,
            answer: r.answer,
            guesses: r.results
              .filter((g) => userOf.has(g.playerId))
              .map((g) => ({ userId: userOf.get(g.playerId)!, guess: g.guess, pick: g.pick, points: g.points })),
          })),
        }),
      );
    } catch (err) {
      console.error("Couldn't save the game", err);
    }
  }

  /**
   * Save a finished Daily: the game (for its answers page) and the play, with its score for each question and one
   * more player at each of those scores in the day's counts, all in one transaction.
   */
  private async saveDaily(player: Player): Promise<void> {
    const room = this.room!;
    const daily = room.daily!;
    const history = room.history ?? [];
    const scores = history.map((r) => r.results.find((g) => g.playerId === player.id)?.points ?? 0);
    const finishedAt = Date.now();
    try {
      room.gameId = await announceSaved(this.env, this.ctx.getWebSockets(), (env) =>
        saveBallparkGame(
          env,
          {
            settings: { ...room.settings, mode: "daily", day: daily.day, number: daily.number },
            startedAt: room.startedAt ?? finishedAt,
            finishedAt,
            players: [{ userId: player.userId!, name: player.name, score: player.score }],
            questions: history.map((r) => ({
              questionId: r.questionId,
              prompt: r.prompt,
              unit: r.unit,
              answer: r.answer,
              guesses: r.results
                .filter((g) => g.playerId === player.id)
                .map((g) => ({ userId: player.userId!, guess: g.guess, pick: g.pick, points: g.points })),
            })),
            keepDisplayNames: true,
          },
          (gameId) => [
            startPlayStatement(env, DAILY_GAME, daily.day, player.userId!),
            ...finishPlayStatements(env, {
              game: DAILY_GAME,
              day: daily.day,
              userId: player.userId!,
              total: player.score,
              scores,
              gameId,
              finishedAt,
            }),
          ],
        ),
      );
    } catch (err) {
      console.error("Couldn't save a Daily", err);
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

  // ── Persistence and broadcasting ─────────────────────────────────────────
  /** Delete the room and everything stored for it. Its code then works like one that was never used. */
  private async destroy(): Promise<void> {
    this.room = null;
    await this.ctx.storage.deleteAlarm();
    await this.ctx.storage.deleteAll();
  }

  private async save(extraTtl?: number): Promise<void> {
    const room = this.room;
    if (!room) return;
    await this.ctx.storage.put("room", room);
    // Wake up for the question timer, or to delete the room once it's been empty long enough.
    const times: number[] = [];
    if (room.phase === "question" && room.deadline) times.push(room.deadline);
    const host = room.players.find((p) => p.id === room.hostId);
    if (host && !host.connected && host.awayAt && Date.now() - host.awayAt < HOST_GRACE_MS) times.push(host.awayAt + HOST_GRACE_MS);
    if (room.emptySince && (!room.daily || room.gameId)) {
      times.push(room.emptySince + (extraTtl ?? (room.players.length ? EMPTY_ROOM_TTL_MS : UNUSED_ROOM_TTL_MS)));
    }
    if (this.screens().length) times.push(nextScreenCheck());
    if (times.length) await this.ctx.storage.setAlarm(Math.min(...times));
    else await this.ctx.storage.deleteAlarm();
  }

  /** Everyone's view of the room: each player as themselves, each TV as nobody (`you` is empty). */
  private broadcast(gone?: WebSocket): void {
    const room = this.room;
    if (!room) return;
    for (const ws of this.ctx.getWebSockets()) {
      if (ws === gone) continue;
      const tag = this.ctx.getTags(ws)[0];
      const playerId = tag === SCREEN ? "" : tag;
      if (playerId && !room.players.some((p) => p.id === playerId)) continue;
      try {
        ws.send(JSON.stringify({ type: "state", room: this.view(playerId, gone), you: playerId, now: Date.now() } satisfies ServerMessage));
      } catch {
        // The socket is closing; its close handler will tidy up.
      }
    }
  }

  /** What one player (or, with no id, a TV) is allowed to see. Other players' guesses stay hidden until the reveal. */
  private view(playerId: string, gone?: WebSocket): RoomView {
    const room = this.room!;
    const q = room.phase === "question" || room.phase === "reveal" ? resolveQuestion(room.questionIds[room.round]) : undefined;
    const hostId = this.effectiveHostId();
    return {
      code: room.code,
      phase: room.phase,
      settings: room.settings,
      players: room.players.map((p) => ({
        id: p.id,
        name: p.name,
        isHost: p.id === hostId,
        connected: p.connected,
        score: p.score,
        answered: room.phase === "question" && p.id in room.guesses,
        color: p.color ?? 0,
      })),
      round: room.round,
      totalRounds: room.questionIds.length || room.settings.rounds,
      question: q ? { id: q.id, prompt: q.prompt, unit: q.unit, countLabel: q.countLabel, pick: q.pick, scales: hasScales(q) } : null,
      deadline: room.phase === "question" ? room.deadline : null,
      yourGuess: room.phase === "question" ? (room.guesses[playerId] ?? null) : null,
      yourPick: room.phase === "question" ? (room.picks?.[playerId] ?? null) : null,
      reveal: room.phase === "reveal" ? room.reveal : null,
      gameId: room.phase === "finished" ? (room.gameId ?? null) : null,
      daily: room.daily ? { day: room.daily.day, number: room.daily.number, saved: !!room.gameId } : null,
      screens: this.screens(gone).length,
    };
  }
}
