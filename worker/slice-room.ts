// One Slice room. Each room code maps to one instance of this Durable Object, which holds the room's state and
// every player's WebSocket. Like BallparkRoom it uses WebSocket hibernation: all state is saved to storage and
// reloaded when the room wakes up, so an idle room costs nothing.
//
// The rules: each category has 5 to 8 hidden answers (usually 8) worth 100 points in total. Players take turns naming one. A right
// answer scores its points; a wrong one (or running out of time) costs a life. Everyone starts each category with
// the same number of lives (the host picks it); a player with none left sits out the rest of the category. The
// category ends when every answer is found or nobody has a life left. The first category's turn order is random;
// after that, the lowest total goes first.
//
// In a race (settings.mode "race") there are no turns: everyone with lives guesses at once, the first to name an
// answer gets it, and the category has one clock (raceTimer) for everyone. Each category starts with a 3-2-1.
import { DurableObject } from "cloudflare:workers";
import { CATEGORIES, getCategory, matchTyped, pickCategoryIds } from "../src/games/slice/categories";
import { LISTS } from "../src/games/slice/lists";
import { compactText } from "../src/games/slice/match";
import {
  COUNTDOWN_SECONDS,
  DEFAULT_LIVES,
  DEFAULT_RACE_TIMER,
  LIVES_OPTIONS,
  MAX_PLAYERS,
  MODE_OPTIONS,
  PING,
  PONG,
  RACE_TIMER_OPTIONS,
  ROUND_OPTIONS,
  TIMER_OPTIONS,
  cleanName,
  type ClientMessage,
  type JoinError,
  type Phase,
  type RoomView,
  type ServerMessage,
  type Settings,
  type TurnLogEntry,
} from "../src/games/slice/protocol";
import type { Env } from "./env";
import { defaultName, isDefaultName } from "../src/lib/rooms/names";
import { moveRoom, movedResponse, openResponse } from "./room-codes";
import type { MovedMessage } from "../src/lib/rooms/switch";
import { saveGameSummary } from "./history";
import { finishPlayStatements, startPlay, startPlayStatement } from "./daily";
import { DAILY_CATEGORIES, DAILY_GAME, DAILY_LIVES, DAILY_TIMER } from "../src/games/slice/dailySettings";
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
  color: number;
  /** Their user in the database (from their session cookie), so the game can be saved to their history. */
  userId?: string;
  /** Left mid-game with Leave room: kept (with their points) so they can come back, but skipped and not counted. */
  left?: boolean;
}

/** A finished category, kept until the game ends so it can be saved. */
interface CategoryRecord {
  categoryId: string;
  foundBy: (string | null)[];
  log: TurnLogEntry[];
}

interface RoomState {
  code: string;
  createdAt: number;
  phase: Phase;
  hostId: string | null;
  players: Player[];
  settings: Settings;
  categoryIds: string[];
  round: number;
  /** For each answer in the current category: who found it, or null. */
  foundBy: (string | null)[];
  /** Indexes of the answers found so far, in the order they were found. */
  foundOrder: number[];
  order: string[];
  /** Index into `order` of whose turn it is, or -1. */
  turnIndex: number;
  deadline: number | null;
  /** At the start of a game (and every category of a race): when the 3-2-1 countdown ends and guessing starts. */
  startsAt?: number | null;
  /** A race that paused because everyone dropped out: how long its clock had left (ms). */
  pausedLeft?: number | null;
  /** With unlimited time: when to skip the turn of a player who disconnected on their turn. */
  skipAt: number | null;
  /** Lives left in this category, by player id. Missing in rooms saved before lives existed. */
  lives?: Record<string, number>;
  /** From rooms saved before lives existed; no longer used. */
  misses?: number;
  /** Wrong answers named so far this category (pick-list ids), so nobody wastes a turn repeating one. */
  wrongIds: string[];
  roundPoints: Record<string, number>;
  log: TurnLogEntry[];
  /** When the last player disconnected; the room is deleted after it's been empty for a while. */
  emptySince: number | null;
  startedAt?: number;
  history: CategoryRecord[];
  gameId: string | null;
  /** Categories the host skipped this game, so they don't come back. Missing in rooms saved before skipping. */
  skippedIds?: string[];
  /** The title of the category just skipped, shown until the first guess in its replacement. */
  skipped?: string | null;
  /**
   * Set for a daily pie: a one-player room for one person's play of one day, kept until they finish (it's never
   * deleted for being empty before then). Leaving pauses it; see handleDisconnect.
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
/** With unlimited time, how long to wait for someone who dropped out on their turn before skipping them. */
const DISCONNECTED_TURN_GRACE_MS = 20 * 1000;

function shuffle<T>(items: T[]): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** A category's answers as played, saved with the game so later changes to the category don't change its results. */
const savedAnswers = (categoryId: string) =>
  getCategory(categoryId)?.answers.map(({ id, label, valueText, points }) => ({ id, label, valueText, points })) ?? [];
export class SliceRoom extends DurableObject<Env> {
  private room: RoomState | null = null;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    // Browsers ping now and then to check their connection; Cloudflare answers without waking the room.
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
      this.room = {
        code: url.searchParams.get("code") ?? "",
        reservedHost: url.searchParams.get("host"),
        createdAt: Date.now(),
        phase: "lobby",
        hostId: null,
        players: [],
        settings: { rounds: 5, timer: 30, lives: DEFAULT_LIVES, mode: "turns", raceTimer: DEFAULT_RACE_TIMER },
        categoryIds: [],
        round: 0,
        foundBy: [],
        foundOrder: [],
        order: [],
        turnIndex: -1,
        deadline: null,
        skipAt: null,
        lives: {},
        wrongIds: [],
        roundPoints: {},
        log: [],
        emptySince: Date.now(),
        history: [],
        gameId: null,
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
    if (url.searchParams.get("screen") === "1") return this.connectScreen();

    const pair = new WebSocketPair();
    const [client, server] = [pair[0], pair[1]];
    const name = cleanName(url.searchParams.get("name") ?? "");
    const token = url.searchParams.get("token") ?? "";
    const userId = request.headers.get(USER_HEADER) ?? undefined;
    // A daily pie (only the Worker can send these parameters; see index.ts). The first visit sets up the room.
    const result = url.pathname.endsWith("/daily") ? await this.joinDaily(url, name, userId) : this.join(name, token, userId);

    if ("error" in result) {
      // Accept, explain, and close: a browser can't read the reason from a refused WebSocket handshake.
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

  /** A TV joining the room (see /tv). Only rooms with friends: not a daily pie. */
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
    // Everyone hears about it: phones show less while a TV is showing the room.
    this.broadcast();
    await this.save(); // (To check on it now and then.)
    return new Response(null, { status: 101, webSocket: client });
  }

  /** The TVs showing the room, apart from `gone` (one that's just closed). */
  private screens(gone?: WebSocket): WebSocket[] {
    return this.ctx.getWebSockets(SCREEN).filter((ws) => ws !== gone && ws.readyState === WebSocket.OPEN);
  }

  /**
   * A pie started back when the daily had more categories (10, until November 2026): cut it to the first
   * DAILY_CATEGORIES, like migration 0004 did to the saved ones. If it was already past them, it ends here, with only
   * the first ones' points counting, and is saved.
   */
  private async trimDaily(owner: Player): Promise<void> {
    const room = this.room!;
    if (room.categoryIds.length <= DAILY_CATEGORIES) return;
    room.categoryIds = room.categoryIds.slice(0, DAILY_CATEGORIES);
    room.settings = { ...room.settings, rounds: DAILY_CATEGORIES };
    if (room.round < DAILY_CATEGORIES) return;
    room.history = room.history.slice(0, DAILY_CATEGORIES);
    owner.score = room.history.reduce((sum, c) => {
      const answers = getCategory(c.categoryId)?.answers ?? [];
      return sum + c.foundBy.reduce((s, by, i) => s + (by === owner.id ? (answers[i]?.points ?? 0) : 0), 0);
    }, 0);
    room.round = DAILY_CATEGORIES - 1;
    this.clearCategory();
    room.phase = "finished";
    await this.saveGame();
    await this.save();
  }

  /** Join (or, the first time, set up and start) a daily pie: a room only its owner can play. */
  private async joinDaily(url: URL, name: string, userId?: string): Promise<{ player: Player } | { error: JoinError }> {
    if (!userId) return { error: "no_room" };
    const day = url.searchParams.get("day") ?? "";
    const categoryIds = JSON.parse(url.searchParams.get("ids") ?? "[]") as string[];
    // The day was picked again since this room was set up (by hand, in the database): its old game is void, start over.
    if (this.room?.daily && !categoryIds.every((id, i) => this.room!.categoryIds[i] === id)) await this.destroy();
    if (!this.room) {
      if (!day || !categoryIds.length) return { error: "no_room" };
      this.room = {
        code: "PIE",
        createdAt: Date.now(),
        phase: "lobby",
        hostId: null,
        players: [],
        settings: { rounds: DAILY_CATEGORIES, timer: DAILY_TIMER, lives: DAILY_LIVES, mode: "turns", raceTimer: DEFAULT_RACE_TIMER },
        categoryIds,
        round: 0,
        foundBy: [],
        foundOrder: [],
        order: [],
        turnIndex: -1,
        deadline: null,
        skipAt: null,
        lives: {},
        wrongIds: [],
        roundPoints: {},
        log: [],
        emptySince: null,
        history: [],
        gameId: null,
        daily: { day, number: Number(url.searchParams.get("number")) || 0, userId },
      };
    }
    const room = this.room;
    if (room.daily?.userId !== userId) return { error: "no_room" };
    const owner = room.players[0];
    if (owner) {
      await this.trimDaily(owner);
      return this.join(name, owner.token, userId);
    }
    // First visit: the one player, and straight into the first category.
    const player: Player = {
      id: crypto.randomUUID(),
      name: name || "You",
      token: crypto.randomUUID(),
      joinedAt: Date.now(),
      score: 0,
      connected: true,
      color: 0,
      userId,
    };
    room.players.push(player);
    room.hostId = player.id;
    this.startGame();
    // Not waited on: the main database may be far away. Saving the finish records the start too, if it's missing.
    this.ctx.waitUntil(
      startPlay(this.env, DAILY_GAME, room.daily.day, userId).catch((err) =>
        console.error("Couldn't record the start of a daily pie", err),
      ),
    );
    return { player };
  }

  private join(name: string, token: string, userId?: string): { player: Player } | { error: JoinError } {
    const room = this.room;
    if (!room) return { error: "no_room" };

    const returning = token ? room.players.find((p) => p.token === token) : undefined;
    if (returning) {
      const wasEmpty = !room.players.some((p) => p.connected);
      returning.connected = true;
      returning.awayAt = undefined;
      returning.userId ??= userId;
      room.emptySince = null;
      if (room.phase === "turns" && this.racing()) {
        // A race paused with nobody here: its clock starts again with the time it had left.
        if (wasEmpty && room.pausedLeft != null) {
          room.deadline = Math.max(Date.now(), room.startsAt ?? 0) + room.pausedLeft;
          room.pausedLeft = null;
        }
      } else if (room.phase === "turns") {
        const turn = room.players.find((p) => p.id === this.currentTurn());
        if (turn?.id === returning.id) {
          // Back on their own turn: no need to skip them, and if the game was paused, the clock starts again.
          room.skipAt = null;
          if (room.settings.timer && !room.deadline) room.deadline = Math.max(Date.now(), room.startsAt ?? 0) + room.settings.timer * 1000;
        } else if (wasEmpty && !turn?.connected) {
          // The game was paused with nobody here: start again with the first player who's here.
          this.giveTurn(room.turnIndex);
        }
      }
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
    // Players who left mid-game don't take up a place.
    if (room.players.filter((p) => !p.left).length >= MAX_PLAYERS) return { error: "room_full" };

    const taken = new Set(room.players.map((p) => p.color));
    const player: Player = {
      id: crypto.randomUUID(),
      name,
      token: crypto.randomUUID(),
      joinedAt: Date.now(),
      score: 0,
      connected: true,
      color: [...Array(MAX_PLAYERS).keys()].find((c) => !taken.has(c)) ?? room.players.length,
      userId,
    };
    room.players.push(player);
    room.emptySince = null;
    // In a room switched from another game, that room's host is host here too, even if someone else got here first.
    if (room.reservedHost && name.toLowerCase() === room.reservedHost.toLowerCase()) {
      room.hostId = player.id;
      room.reservedHost = null;
    } else if (!room.hostId) room.hostId = player.id;
    // Joining mid-category: they go last in this category's turn order, with a full set of lives.
    if (room.phase === "turns") {
      room.order.push(player.id);
      room.lives = { ...room.lives, [player.id]: room.settings.lives ?? DEFAULT_LIVES };
    }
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
          // Only what changed comes (one tap, one setting), so two quick taps can't undo each other. (A room from
          // before races existed has neither race setting: it takes turns.)
          const s = { ...room.settings, ...msg.settings };
          const { mode = "turns", raceTimer = DEFAULT_RACE_TIMER } = s;
          if (!ROUND_OPTIONS.includes(s.rounds) || !TIMER_OPTIONS.includes(s.timer) || !LIVES_OPTIONS.includes(s.lives)) return;
          if (!MODE_OPTIONS.includes(mode) || !RACE_TIMER_OPTIONS.includes(raceTimer)) return;
          room.settings = { rounds: s.rounds, timer: s.timer, lives: s.lives, mode, raceTimer };
        }
        break;

      case "start":
        if (!isHost || (room.phase !== "lobby" && room.phase !== "finished") || room.daily) return;
        this.startGame();
        break;

      case "guess": {
        // Still counting down: the game hasn't started yet.
        if (room.phase === "turns" && room.startsAt && Date.now() < room.startsAt) return;
        const racing = this.racing();
        if (room.phase !== "turns" || (racing ? this.livesLeft(player.id) <= 0 : this.currentTurn() !== player.id)) {
          // Out of lives in a race: they sit out the rest of it (their box is closed), so there's nothing to say.
          if (racing && room.phase === "turns") return;
          // Usually a guess that was on its way when the turn (or the race) ran out: say so, rather than saying nothing.
          const message = racing ? "Too late: the category had ended." : "Too late: your turn had ended.";
          ws.send(JSON.stringify({ type: "notice", message } satisfies ServerMessage));
          return;
        }
        const category = getCategory(room.categoryIds[room.round]);
        if (!category) return;
        // A pick from the category's list, or (with no list) typed text, matched by name and small typos.
        let index: number;
        let named: string;
        let key: string;
        if (category.list) {
          const pick = "pick" in msg ? String(msg.pick) : "";
          const option = LISTS[category.list].options.find((o) => o.id === pick);
          if (!option) return;
          index = category.answers.findIndex((a) => a.id === pick || a.altIds?.includes(pick));
          named = option.name;
          key = pick;
        } else {
          const typed = "text" in msg ? String(msg.text).replace(/\s+/g, " ").trim().slice(0, 60) : "";
          if (!compactText(typed)) return;
          index = matchTyped(category, typed) ?? -1;
          named = typed;
          key = compactText(typed);
        }
        if (index >= 0 && room.foundBy[index]) {
          // Already found: not a miss, and it's still their turn (in a race, someone was quicker).
          const finder = room.players.find((p) => p.id === room.foundBy[index]);
          const label = category.answers[index].label;
          const message =
            racing && finder && finder.id !== player.id ? `${finder.name} got ${label} first.` : `${label} has already been guessed.`;
          ws.send(JSON.stringify({ type: "notice", message } satisfies ServerMessage));
          return;
        }
        if (index < 0 && room.wrongIds.includes(key)) {
          // Someone already tried it: tell them, and let them pick again.
          ws.send(
            JSON.stringify({
              type: "notice",
              message: `${named} has already been guessed.`,
            } satisfies ServerMessage),
          );
          return;
        }
        if (index >= 0) {
          const answer = category.answers[index];
          room.foundBy[index] = player.id;
          room.foundOrder.push(index);
          player.score += answer.points;
          room.roundPoints[player.id] = (room.roundPoints[player.id] ?? 0) + answer.points;
          room.log.push({ playerId: player.id, result: "right", label: answer.label, points: answer.points });
        } else {
          room.wrongIds.push(key);
          this.loseLife(player.id);
          room.log.push({ playerId: player.id, result: "wrong", label: named, points: 0 });
        }
        if (racing) this.raceGoesOn();
        else this.nextTurn();
        break;
      }

      case "next":
        if (!isHost || room.phase !== "reveal") return;
        if (room.round + 1 < room.categoryIds.length) {
          room.round += 1;
          // A race counts down to every category, so everyone starts together.
          this.startCategory(this.racing() ? COUNTDOWN_SECONDS : 0);
        } else {
          room.phase = "finished";
          await this.saveGame();
        }
        break;

      case "skip": {
        if (!isHost || room.phase !== "turns" || room.daily) return;
        const replacement = this.unusedCategoryId();
        if (!replacement) return;
        const skippedId = room.categoryIds[room.round];
        // Points found in the skipped category don't count.
        for (const p of room.players) p.score -= room.roundPoints[p.id] ?? 0;
        room.skippedIds = [...(room.skippedIds ?? []), skippedId];
        room.categoryIds[room.round] = replacement;
        this.startCategory(this.racing() ? COUNTDOWN_SECONDS : 0);
        room.skipped = getCategory(skippedId)?.title ?? null;
        break;
      }

      case "playAgain":
        if (!isHost || room.phase !== "finished" || room.daily) return;
        room.players = room.players.filter((p) => p.connected);
        room.players.forEach((p, i) => {
          p.score = 0;
          p.color = i;
        });
        room.phase = "lobby";
        room.categoryIds = [];
        room.round = 0;
        room.history = [];
        room.gameId = null;
        room.skippedIds = [];
        this.clearCategory();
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

      case "switchGame": {
        if (!isHost || room.phase !== "lobby" || room.daily) return;
        const moved = await moveRoom(
          this.env,
          this.ctx,
          { game: "slice", code: room.code, host: player.name },
          msg.game,
          this.screens().length > 0,
        );
        if (!moved) return;
        room.movedTo = moved;
        await this.save();
        return;
      }

      case "dropScreens":
        if (!isHost || room.daily) return;
        for (const s of this.screens()) {
          s.send(JSON.stringify({ type: "error", error: "kicked" } satisfies ServerMessage));
          s.close(4002, "kicked");
        }
        break;

      case "leave":
        if (room.daily) {
          // Leaving a daily pie in the middle of a category costs a heart (the turn you walked out on), then the
          // pie waits for you with no clock running. Between categories, it just waits.
          this.pauseDaily(player);
          if (room.phase === "turns" && this.currentTurn() === player.id) {
            this.loseLife(player.id);
            room.log.push({ playerId: player.id, result: "timeout", label: "", points: 0 });
            this.nextTurn();
          }
          await this.saveIfGameOver();
          await this.save();
          ws.close(1000, "left");
          return;
        }
        if (room.phase === "lobby") {
          this.removePlayer(player.id);
        } else {
          // Mid-game, keep their points in case they come back (see join); until then they're skipped.
          player.left = true;
          player.connected = false;
          if (room.phase === "turns" && this.racing()) this.raceGoesOn();
          else if (room.phase === "turns" && this.currentTurn() === player.id) {
            if (this.connectedWithLives().length) this.nextTurn();
            else this.endCategory();
          }
          if (!room.players.some((p) => p.connected)) room.emptySince = Date.now();
        }
        ws.close(1000, "left");
        // The last one out: there's nothing to come back to, so delete the room now instead of letting it expire.
        // (A dropped connection still keeps the room for a while, in case they're only refreshing.)
        if (!room.players.some((p) => p.connected)) {
          await this.saveIfGameOver();
          await this.destroy();
          return;
        }
        break;

      default:
        return;
    }

    await this.saveIfGameOver();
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
    const stillOpen = this.ctx.getWebSockets(player.id).some((s) => s !== ws && s.readyState === WebSocket.OPEN);
    if (stillOpen) return;

    if (room.daily) {
      this.pauseDaily(player);
      await this.save();
      return;
    }

    // Keep their spot and score so they can come back. If it was their turn: with a timer, the clock keeps
    // running; with unlimited time, wait a little (they may be refreshing), then skip them so the others can
    // carry on. If nobody's left, the game pauses (no clock, no skipping) until someone comes back.
    player.connected = false;
    player.awayAt = Date.now();
    const anyoneHere = room.players.some((p) => p.connected);
    if (room.phase === "turns" && this.currentTurn() === player.id && !room.settings.timer && anyoneHere) {
      room.skipAt = Date.now() + DISCONNECTED_TURN_GRACE_MS;
    }
    if (!anyoneHere) {
      room.emptySince = Date.now();
      // A race's clock stops, and starts again with the time it had left when someone comes back (see join).
      if (room.phase === "turns" && this.racing() && room.deadline) {
        room.pausedLeft = Math.max(0, room.deadline - Math.max(Date.now(), room.startsAt ?? 0));
      }
      room.deadline = null;
      room.skipAt = null;
    }
    await this.save();
    this.broadcast();
  }

  /**
   * A daily pie's player is gone. The turn they were on keeps its clock: if it runs out, that costs a heart as
   * usual (see alarm), and then the game waits, with no clock, until they come back (see join).
   */
  private pauseDaily(player: Player): void {
    const room = this.room!;
    player.connected = false;
    room.emptySince = Date.now();
    room.skipAt = null;
  }

  // ── Timers and cleanup ───────────────────────────────────────────────────
  async alarm(): Promise<void> {
    const room = this.room;
    if (!room) return;
    // A TV that stopped pinging (switched off, say) is gone.
    if (dropSilentScreens(this.ctx)) this.broadcast();
    const now = Date.now();
    // A TV is showing the room (maybe one that made it, see /tv): it's kept for whoever joins, until the TV goes.
    if (room.emptySince && this.screens().length) room.emptySince = now;
    // A daily pie is only deleted once it's finished and saved (the results then come from the database).
    if (room.emptySince && !room.players.some((p) => p.connected) && (!room.daily || room.gameId)) {
      const ttl = room.players.length ? EMPTY_ROOM_TTL_MS : UNUSED_ROOM_TTL_MS;
      if (now - room.emptySince >= ttl) {
        await this.destroy();
        return;
      }
    }
    const turn = this.currentTurn();
    if (room.phase === "turns" && this.racing()) {
      // The race's clock ran out: the category's over (that costs nobody a life).
      if (room.deadline && now >= room.deadline - 50) {
        this.endCategory();
        this.broadcast();
      }
    }
    // (A daily pie's clock runs out even with its player away: see pauseDaily.)
    else if (room.phase === "turns" && turn && (room.daily || room.players.some((p) => p.connected))) {
      if (room.deadline && now >= room.deadline - 50) {
        // Out of time: that costs a life.
        this.loseLife(turn);
        room.log.push({ playerId: turn, result: "timeout", label: "", points: 0 });
        this.nextTurn();
        this.broadcast();
      } else if (room.skipAt && now >= room.skipAt) {
        // Gone too long on their turn (unlimited time): skip them, without costing a life. If they were the only
        // one left with lives, the category's over.
        if (this.connectedWithLives().length) this.nextTurn();
        else this.endCategory();
        this.broadcast();
      }
    }
    await this.saveIfGameOver();
    await this.save();
    // Also wakes when the host has been away too long: someone else gets the controls.
    this.broadcast();
  }

  // ── Game flow ────────────────────────────────────────────────────────────
  private startGame(): void {
    const room = this.room!;
    room.players = room.players.filter((p) => p.connected);
    room.players.forEach((p, i) => {
      p.score = 0;
      p.color = i;
    });
    // A daily pie's categories are set when its room is made.
    if (!room.daily) room.categoryIds = pickCategoryIds(Math.min(room.settings.rounds, CATEGORIES.length));
    room.round = 0;
    room.startedAt = Date.now();
    room.history = [];
    room.gameId = null;
    room.skippedIds = [];
    // With friends, a 3-2-1 countdown first, showing the first category.
    this.startCategory(room.daily ? 0 : COUNTDOWN_SECONDS);
  }

  /** A random category this game hasn't played, isn't playing and hasn't skipped, or null if there's none. */
  private unusedCategoryId(): string | null {
    const room = this.room!;
    const used = new Set([...room.categoryIds, ...(room.skippedIds ?? [])]);
    const left = CATEGORIES.filter((c) => !used.has(c.id));
    return left.length ? left[Math.floor(Math.random() * left.length)].id : null;
  }

  private clearCategory(): void {
    const room = this.room!;
    room.foundBy = [];
    room.foundOrder = [];
    room.order = [];
    room.turnIndex = -1;
    room.deadline = null;
    room.skipAt = null;
    room.lives = {};
    room.misses = undefined;
    room.wrongIds = [];
    room.roundPoints = {};
    room.log = [];
    room.skipped = null;
    room.startsAt = null;
    room.pausedLeft = null;
  }

  /** `countdown`: seconds to count down before the first turn (its clock starts after). */
  private startCategory(countdown = 0): void {
    const room = this.room!;
    this.clearCategory();
    room.phase = "turns";
    if (countdown) room.startsAt = Date.now() + countdown * 1000;
    room.foundBy = Array(getCategory(room.categoryIds[room.round])?.answers.length ?? 0).fill(null);
    // First category: random order. After that, lowest total first, with ties in random order.
    const shuffled = shuffle(room.players);
    room.order = (room.round === 0 ? shuffled : shuffled.sort((a, b) => a.score - b.score)).map((p) => p.id);
    const lives = room.settings.lives ?? DEFAULT_LIVES;
    room.lives = Object.fromEntries(room.order.map((id) => [id, lives]));
    if (this.racing()) {
      // No turns: one clock for the whole category, from the end of its countdown.
      room.deadline = Math.max(Date.now(), room.startsAt ?? 0) + (room.settings.raceTimer ?? DEFAULT_RACE_TIMER) * 1000;
      return;
    }
    this.nextTurn();
  }

  /** Whether this game is a race: everyone at once, first to name an answer gets it (never a daily pie). */
  private racing(): boolean {
    const room = this.room!;
    return room.settings.mode === "race" && !room.daily;
  }

  /**
   * In a race, after a guess or someone leaving: the category ends once every answer's found or nobody still playing
   * has a life left. (Someone who's only dropped out, maybe refreshing, still counts: the clock ends it if they don't
   * come back.)
   */
  private raceGoesOn(): void {
    const room = this.room!;
    const anyLives = room.order.some((id) => this.livesLeft(id) > 0 && !room.players.find((p) => p.id === id)?.left);
    if (room.foundBy.every((f) => f) || !anyLives) this.endCategory();
  }

  private livesLeft(id: string): number {
    return this.room!.lives?.[id] ?? 0;
  }

  private loseLife(id: string): void {
    const room = this.room!;
    room.lives = { ...room.lives, [id]: Math.max(0, this.livesLeft(id) - 1) };
  }

  /** Players still in this category (with lives left) who are connected. */
  private connectedWithLives(): string[] {
    const room = this.room!;
    return room.order.filter((id) => this.livesLeft(id) > 0 && room.players.find((p) => p.id === id)?.connected);
  }

  private currentTurn(): string | null {
    const room = this.room!;
    return room.phase === "turns" && room.turnIndex >= 0 ? (room.order[room.turnIndex] ?? null) : null;
  }

  /**
   * Pass the turn to the next player in order who has lives left and is connected, or end the category if every
   * answer is found or nobody has a life left. A player who's disconnected keeps their place and lives but is
   * skipped.
   */
  private nextTurn(): void {
    const room = this.room!;
    const allFound = room.foundBy.every((f) => f);
    const anyLives = room.order.some((id) => this.livesLeft(id) > 0);
    if (allFound || !anyLives) {
      this.endCategory();
      return;
    }
    this.giveTurn(room.turnIndex + 1);
  }

  /**
   * Give the turn to the first connected player with lives left, in turn order from position `from`. If nobody
   * with lives is connected, the turn waits on the next player with lives, with no clock running: until someone
   * comes back (see join) if the room's empty, or for a short grace period if others are here (see alarm).
   */
  private giveTurn(from: number): void {
    const room = this.room!;
    room.deadline = null;
    room.skipAt = null;
    const n = room.order.length;
    if (!n) {
      this.endCategory();
      return;
    }
    const start = ((from % n) + n) % n;
    let waitOn = -1;
    for (let step = 0; step < n; step++) {
      const i = (start + step) % n;
      if (this.livesLeft(room.order[i]) <= 0) continue;
      if (waitOn < 0) waitOn = i;
      if (room.players.find((p) => p.id === room.order[i])?.connected) {
        room.turnIndex = i;
        // (The first turn's clock starts once the countdown's over.)
        const from = Math.max(Date.now(), room.startsAt ?? 0);
        room.deadline = room.settings.timer ? from + room.settings.timer * 1000 : null;
        return;
      }
    }
    if (waitOn < 0) {
      this.endCategory();
      return;
    }
    room.turnIndex = waitOn;
    if (room.players.some((p) => p.connected)) room.skipAt = Date.now() + DISCONNECTED_TURN_GRACE_MS;
  }

  private endCategory(): void {
    const room = this.room!;
    room.phase = "reveal";
    room.turnIndex = -1;
    room.deadline = null;
    room.skipAt = null;
    room.history.push({ categoryId: room.categoryIds[room.round], foundBy: [...room.foundBy], log: [...room.log] });
  }

  private removePlayer(id: string): void {
    const room = this.room!;
    const wasTurn = this.currentTurn() === id;
    const at = room.order.indexOf(id);
    room.players = room.players.filter((p) => p.id !== id);
    if (room.lives) delete room.lives[id];
    if (at >= 0) {
      room.order.splice(at, 1);
      // Keep pointing at the same player (or, if it was the removed player's turn, at the one before the next).
      if (at < room.turnIndex || wasTurn) room.turnIndex -= 1;
    }
    if (room.hostId === id) {
      room.hostId = room.players.slice().sort((a, b) => a.joinedAt - b.joinedAt)[0]?.id ?? null;
    }
    if (room.phase === "turns" && this.racing()) this.raceGoesOn();
    else if (room.phase === "turns" && wasTurn) this.nextTurn();
    if (!room.players.some((p) => p.connected)) room.emptySince = Date.now();
  }

  /**
   * Once the last category ends, the game's over: save it right away, rather than waiting for the host to tap
   * "See final results" (they might never). Saving twice is harmless: saveGame does nothing once there's a gameId.
   */
  private async saveIfGameOver(): Promise<void> {
    const room = this.room;
    if (room?.phase === "reveal" && room.round + 1 >= room.categoryIds.length && !room.gameId) await this.saveGame();
  }

  /** Save the finished game, so it shows up in each player's history. A failed save doesn't stop the game. */
  private async saveGame(): Promise<void> {
    const room = this.room!;
    if (room.gameId || !room.history.length) return;
    const seen = new Set<string>();
    const players = room.players.filter((p) => p.userId && !seen.has(p.userId) && seen.add(p.userId));
    if (!players.length) return;
    const nameOf = new Map(room.players.map((p) => [p.id, p.name]));
    if (room.daily) {
      await this.saveDaily(players[0]);
      return;
    }
    // A game played alone isn't kept: it isn't in anyone's recent games or stats.
    if (players.length < 2) return;
    try {
      room.gameId = await announceSaved(this.env, this.ctx.getWebSockets(), (env) =>
        saveGameSummary(env, {
          gameType: "slice",
          // The settings, plus what happened in each category, so a results page can be built later.
          settings: {
            ...room.settings,
            categories: room.history.map((c) => ({
              id: c.categoryId,
              foundBy: c.foundBy.map((id) => (id ? (nameOf.get(id) ?? null) : null)),
              answers: savedAnswers(c.categoryId),
            })),
            colors: Object.fromEntries(room.players.map((p) => [p.name, p.color])),
          },
          startedAt: room.startedAt ?? Date.now(),
          finishedAt: Date.now(),
          players: players.map((p) => ({ userId: p.userId!, name: p.name, score: p.score })),
        }),
      );
    } catch (err) {
      console.error("Couldn't save the game", err);
    }
  }

  /**
   * Save a finished daily pie: the game (for the all-pies answers page) and the play, with its points in each category
   * and one more player at each of those scores in the day's counts, all in one transaction.
   */
  private async saveDaily(player: Player): Promise<void> {
    const room = this.room!;
    const daily = room.daily!;
    const history = room.history.slice(0, DAILY_CATEGORIES);
    const scores = history.map((c) => {
      const answers = getCategory(c.categoryId)?.answers ?? [];
      return c.foundBy.reduce((sum, by, i) => sum + (by === player.id ? (answers[i]?.points ?? 0) : 0), 0);
    });
    const finishedAt = Date.now();
    try {
      room.gameId = await announceSaved(this.env, this.ctx.getWebSockets(), (env) =>
        saveGameSummary(
          env,
          {
            gameType: "slice",
            settings: {
              ...room.settings,
              mode: "daily",
              day: daily.day,
              number: daily.number,
              categories: history.map((c) => ({
                id: c.categoryId,
                foundBy: c.foundBy.map((id) => (id ? player.name : null)),
                answers: savedAnswers(c.categoryId),
              })),
              colors: { [player.name]: player.color },
            },
            startedAt: room.startedAt ?? finishedAt,
            finishedAt,
            players: [{ userId: player.userId!, name: player.name, score: player.score }],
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
      console.error("Couldn't save a daily pie", err);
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
    // Wake up when a turn runs out, to skip a disconnected player, or to delete the room once it's been empty.
    const times: number[] = [];
    if (room.phase === "turns" && room.deadline) times.push(room.deadline);
    if (room.phase === "turns" && room.skipAt) times.push(room.skipAt);
    const host = room.players.find((p) => p.id === room.hostId);
    if (host && !host.connected && host.awayAt && Date.now() - host.awayAt < HOST_GRACE_MS) times.push(host.awayAt + HOST_GRACE_MS);
    if (room.emptySince && (!room.daily || room.gameId)) {
      times.push(room.emptySince + (extraTtl ?? (room.players.length ? EMPTY_ROOM_TTL_MS : UNUSED_ROOM_TTL_MS)));
    }
    if (this.screens().length) times.push(nextScreenCheck());
    if (times.length) await this.ctx.storage.setAlarm(Math.min(...times));
    else await this.ctx.storage.deleteAlarm();
  }

  /** Send everyone (players and TVs) the room as it is now. `gone`: a TV's connection that's just closed. */
  private broadcast(gone?: WebSocket): void {
    const room = this.room;
    if (!room) return;
    const view = this.view(gone);
    for (const ws of this.ctx.getWebSockets()) {
      if (ws === gone) continue;
      const tag = this.ctx.getTags(ws)[0];
      if (tag !== SCREEN && !room.players.some((p) => p.id === tag)) continue;
      try {
        // A TV isn't anyone: its "you" is empty.
        ws.send(JSON.stringify({ type: "state", room: view, you: tag === SCREEN ? "" : tag, now: Date.now() } satisfies ServerMessage));
      } catch {
        // The socket is closing; its close handler will tidy up.
      }
    }
  }

  /**
   * What everyone sees. While a category is being played, only the answers found so far are sent, in the order
   * they were found, so nobody can tell how big the rest are (or which of them is left). When the category
   * ends, every answer is sent, biggest first.
   */
  private view(gone?: WebSocket): RoomView {
    const room = this.room!;
    const hostId = this.effectiveHostId();
    const playing = room.phase === "turns" || room.phase === "reveal";
    const category = playing ? getCategory(room.categoryIds[room.round]) : undefined;
    return {
      code: room.code,
      phase: room.phase,
      settings: {
        ...room.settings,
        lives: room.settings.lives ?? DEFAULT_LIVES,
        mode: room.settings.mode ?? "turns",
        raceTimer: room.settings.raceTimer ?? DEFAULT_RACE_TIMER,
      },
      players: room.players.map((p) => ({
        id: p.id,
        name: p.name,
        isHost: p.id === hostId,
        connected: p.connected,
        score: p.score,
        color: p.color,
      })),
      round: room.round,
      totalRounds: room.categoryIds.length || Math.min(room.settings.rounds, CATEGORIES.length),
      categoryCount: CATEGORIES.length,
      category: category
        ? {
            id: category.id,
            title: category.title,
            measure: category.measure,
            note: category.note,
            list: category.list,
            people: !!(category.people || (category.list && LISTS[category.list].people)),
            source: category.source,
            answers: (room.phase === "reveal" ? category.answers.map((_, i) => i) : (room.foundOrder ?? [])).map((i) => {
              const a = category.answers[i];
              const by = room.foundBy[i];
              return { points: a.points, id: a.id, label: a.label, valueText: a.valueText, foundBy: by ?? undefined };
            }),
            remaining: room.phase === "reveal" ? 0 : room.foundBy.filter((f) => !f).length,
          }
        : null,
      order: room.order,
      turn: this.currentTurn(),
      deadline: room.phase === "turns" ? room.deadline : null,
      startsAt: room.phase === "turns" && room.startsAt && room.log.length === 0 ? room.startsAt : null,
      lives: room.lives ?? {},
      wrongIds: room.wrongIds,
      roundPoints: room.roundPoints,
      log: room.log,
      // Shown until the first guess in the replacement category.
      skipped: room.phase === "turns" && room.log.length === 0 ? (room.skipped ?? null) : null,
      canSkip: room.phase === "turns" && !room.daily && this.unusedCategoryId() != null,
      gameId: room.phase === "finished" ? room.gameId : null,
      daily: room.daily ? { day: room.daily.day, number: room.daily.number, saved: !!room.gameId } : null,
      screens: this.screens(gone).length,
    };
  }
}
