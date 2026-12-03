// One Betcha room. Each room code maps to one instance of this Durable Object, which holds the room's state and every
// player's WebSocket. Like the other rooms it uses WebSocket hibernation: state is saved to storage and reloaded when
// the room wakes, so an idle room costs nothing.
//
// The rules (src/games/betcha/settings.ts): a game is a set of face-offs, every pair of players once a round. Each
// face-off: who's playing and the category (the intro), then the two take turns bidding until one says "Prove it!";
// the players sitting out bet on it; then, after a 3-2-1, the last bidder names them against the clock. An open
// category is then judged by the host. Made it: the bidder scores the bid; fell short: the one who called it does.
// The room keeps every deadline, so phones and TVs all move on at the same moment.
import { DurableObject } from "cloudflare:workers";
import {
  PING,
  PONG,
  cleanName,
  type ClientMessage,
  type Faceoff,
  type FaceoffResult,
  type JoinError,
  type Phase,
  type RoomView,
  type ServerMessage,
  type Settings,
} from "../src/games/betcha/protocol";
import {
  BET_POINTS,
  BET_SECONDS,
  BID_SECONDS,
  COUNTDOWN_MS,
  INTRO_MS,
  JUDGE_SECONDS,
  MAX_PLAYERS,
  MIN_PLAYERS,
  NAME_MINUTES,
  OPEN_MAX_BID,
  ROUND_COUNTS,
} from "../src/games/betcha/settings";
import { CATEGORIES, checkAnswer, getCategory, totalOf } from "../src/games/betcha/categories";
import { scheduleFor } from "../src/games/betcha/schedule";
import type { Env } from "./env";
import { defaultName, isDefaultName } from "../src/lib/rooms/names";
import { moveRoom, movedResponse, openResponse } from "./room-codes";
import type { MovedMessage } from "../src/lib/rooms/switch";
import { USER_HEADER } from "./session";
import { acceptScreen, dropSilentScreens, nextScreenCheck, SCREEN } from "./screens";

interface Player {
  id: string;
  name: string;
  /** Secret the player's browser keeps so it can reconnect as the same player. */
  token: string;
  joinedAt: number;
  connected: boolean;
  /** When they lost their connection, if they have. */
  awayAt?: number;
  userId?: string;
  left?: boolean;
  color: number;
  score: number;
  proved: number;
  tried: number;
  called: number;
  bets: number;
}

/** The face-off on now: see Faceoff in protocol.ts, which is how it's shown. */
interface FaceoffState {
  category: string;
  turn: string | null;
  bid: { by: string; n: number } | null;
  namer: string | null;
  caller: string | null;
  /** Players sitting out: their bet (true: makes it), or null for no bet. Missing: not decided yet. */
  bets: Record<string, boolean | null>;
  /** What's been named: shown names and their ids, in the same order. */
  named: string[];
  namedIds: string[];
  /** Open categories: see Faceoff in protocol.ts. */
  marks: (boolean | null)[];
  judge: string | null;
  startsAt: number | null;
  deadline: number | null;
  endedAt: number | null;
  early: boolean;
  result: FaceoffResult | null;
}

interface RoomState {
  code: string;
  createdAt: number;
  phase: Phase;
  hostId: string | null;
  players: Player[];
  settings: Settings;
  /** This game's face-offs and their categories, and which one we're on. */
  schedule: { a: string; b: string }[];
  categories: string[];
  index: number;
  /** Categories played in this room, so the next game tries others first. */
  asked: string[];
  faceoff: FaceoffState | null;
  emptySince: number | null;
  /** A TV has played this result. */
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
/** Phases with a deadline the room acts on. */
const TIMED: Phase[] = ["intro", "bidding", "betting", "naming", "judging"];

const shuffle = <T>(a: T[]): T[] =>
  a
    .map((x) => [Math.random(), x] as const)
    .sort((x, y) => x[0] - y[0])
    .map(([, x]) => x);

export class BetchaRoom extends DurableObject<Env> {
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
        settings: { rounds: 1, minutes: 1 },
        schedule: [],
        categories: [],
        index: 0,
        asked: [],
        faceoff: null,
        emptySince: Date.now(),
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
    const back = (p: Player) => {
      p.connected = true;
      p.awayAt = undefined;
      p.left = false;
      room.emptySince = null;
      return { player: p };
    };
    const returning = token ? room.players.find((p) => p.token === token) : undefined;
    if (returning) {
      returning.userId ??= userId;
      return back(returning);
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
      sameName.userId = userId ?? sameName.userId;
      return back(sameName);
    }
    // A game's face-offs are set when it starts, so nobody new can join until it's over.
    if (room.phase !== "lobby" && room.phase !== "over") return { error: "game_in_progress" };
    if (sameName) name = defaultName(room.players.map((p) => p.name));
    if (room.players.filter((p) => !p.left).length >= MAX_PLAYERS) return { error: "room_full" };
    const player: Player = {
      id: crypto.randomUUID(),
      name,
      token: crypto.randomUUID(),
      joinedAt: Date.now(),
      connected: true,
      userId,
      color: [0, 1, 2, 3].find((c) => !room.players.some((p) => !p.left && p.color === c)) ?? 0,
      score: 0,
      proved: 0,
      tried: 0,
      called: 0,
      bets: 0,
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
    // A TV says one thing: it has played the result. The host's Next waits for it.
    if (playerId === SCREEN) {
      if (msg.type !== "revealDone" || room.phase !== "result" || room.revealDone) return;
      room.revealDone = true;
      await this.save();
      this.broadcast();
      return;
    }
    const player = room.players.find((p) => p.id === playerId);
    if (!player) return;
    const isHost = this.effectiveHostId() === player.id;
    const fo = room.faceoff;
    const now = Date.now();

    switch (msg.type) {
      case "settings": {
        if (!isHost || room.phase !== "lobby") return;
        // Only what changed comes (one tap, one setting), so two quick taps can't undo each other.
        const next = { ...room.settings, ...msg.settings };
        const rounds = ROUND_COUNTS.find((n) => n === next.rounds);
        const minutes = NAME_MINUTES.find((n) => n === next.minutes);
        if (rounds && minutes) room.settings = { rounds, minutes };
        break;
      }
      case "start":
      case "playAgain": {
        if (!isHost || (room.phase !== "lobby" && room.phase !== "over")) return;
        if (this.present().length < MIN_PLAYERS) return;
        this.startGame();
        break;
      }
      case "lobby": {
        if (!isHost || room.phase !== "over") return;
        room.phase = "lobby";
        room.faceoff = null;
        room.players = room.players.filter((p) => !p.left);
        break;
      }
      case "bid": {
        if (room.phase !== "bidding" || !fo || fo.turn !== player.id) return;
        const n = msg.n;
        if (!Number.isInteger(n) || n <= (fo.bid?.n ?? 0) || n > this.maxBid()) return;
        fo.bid = { by: player.id, n };
        this.passTurn();
        // Nothing higher to bid: the other one can only say "Prove it!", so it's said for them.
        if (n === this.maxBid()) this.callProve(fo.turn!);
        break;
      }
      case "prove": {
        if (room.phase !== "bidding" || !fo || fo.turn !== player.id || !fo.bid || fo.bid.by === player.id) return;
        this.callProve(player.id);
        break;
      }
      case "bet": {
        if (room.phase !== "betting" || !fo || !this.watchers().some((w) => w.id === player.id) || player.id in fo.bets) return;
        fo.bets[player.id] = typeof msg.makes === "boolean" ? msg.makes : null;
        if (this.allBetsIn()) this.startNaming();
        break;
      }
      case "answer": {
        if (room.phase !== "naming" || !fo || fo.namer !== player.id || typeof msg.text !== "string") return;
        if (now < (fo.startsAt ?? 0) - 250 || now > (fo.deadline ?? 0)) return;
        const category = getCategory(fo.category);
        if (!category) return;
        const checked = checkAnswer(category, msg.text, fo.namedIds);
        if (checked.kind === "miss") {
          if (category.answers) this.notify(ws, `${msg.text.trim().slice(0, 40)} isn't on the list`, true);
          return;
        }
        if (checked.kind === "repeat") {
          this.notify(ws, `Already got ${checked.label}`, true);
          return;
        }
        fo.named.push(checked.label);
        fo.namedIds.push(checked.id);
        fo.marks.push(category.answers || checked.known ? true : null);
        // Enough that are sure to count: proved it, there and then.
        if (this.sure() >= (fo.bid?.n ?? Infinity)) this.endNaming(true);
        break;
      }
      case "done": {
        // Enough named, not counting any the judge has already ruled out.
        if (room.phase !== "naming" || !fo || fo.namer !== player.id || !fo.bid) return;
        if (fo.marks.filter((m) => m !== false).length < fo.bid.n) return;
        if (getCategory(fo.category)?.answers) return;
        this.endNaming(true);
        break;
      }
      case "mark": {
        const naming = room.phase === "naming";
        if ((!naming && room.phase !== "judging") || !fo || fo.judge !== player.id || typeof msg.counts !== "boolean") return;
        const at = msg.index;
        if (!Number.isInteger(at) || at < 0 || at >= fo.named.length) return;
        // While they're naming, the judge rules on the ones not on our list, once each; changes wait for the judging.
        if (naming && fo.marks[at] !== null) return;
        fo.marks[at] = msg.counts;
        if (!naming) break;
        if (!msg.counts) for (const s of this.ctx.getWebSockets(fo.namer!)) this.notify(s, `${player.name} ruled out ${fo.named[at]}`);
        if (this.sure() >= (fo.bid?.n ?? Infinity)) this.endNaming(true);
        break;
      }
      case "judged": {
        if (room.phase !== "judging" || !fo || fo.judge !== player.id || fo.marks.includes(null)) return;
        this.finish();
        break;
      }
      case "next": {
        if (!isHost || room.phase !== "result") return;
        this.startFaceoff(room.index + 1);
        break;
      }
      case "switchGame": {
        if (!isHost || room.phase !== "lobby") return;
        const moved = await moveRoom(
          this.env,
          this.ctx,
          { game: "betcha", code: room.code, host: player.name },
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
        target.left = true;
        target.connected = false;
        if (room.phase === "lobby") room.players = room.players.filter((p) => p.id !== target.id);
        if (room.hostId === target.id) room.hostId = this.effectiveHostId();
        this.afterLeaving(target.id);
        break;
      }
      case "leave": {
        player.connected = false;
        player.left = true;
        if (room.phase === "lobby") room.players = room.players.filter((p) => p.id !== player.id);
        if (room.hostId === player.id) room.hostId = this.effectiveHostId();
        ws.close(1000, "left");
        if (!room.players.some((p) => p.connected)) room.emptySince = Date.now();
        this.afterLeaving(player.id);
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
    // Someone away doesn't hold up the bets.
    if (room.phase === "betting" && this.allBetsIn()) this.startNaming();
    await this.save();
    this.broadcast();
  }

  /** A deadline (the intro, a bid, the bets, the naming, the judging), or the room has been empty long enough to delete. */
  async alarm(): Promise<void> {
    const room = this.room;
    if (!room) return;
    const fo = room.faceoff;
    if (fo && TIMED.includes(room.phase) && fo.deadline && Date.now() >= fo.deadline) {
      this.timeUp();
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

  /** What happens when the current step's time runs out. */
  private timeUp(): void {
    const room = this.room!;
    const fo = room.faceoff!;
    switch (room.phase) {
      case "intro":
        room.phase = "bidding";
        fo.deadline = Date.now() + BID_SECONDS * 1000;
        return;
      case "bidding":
        // No bid yet: the first bidder bids 1 for them. Otherwise, waiting it out is saying "Prove it!".
        if (!fo.bid) {
          fo.bid = { by: fo.turn!, n: 1 };
          this.passTurn();
        } else this.callProve(fo.turn!);
        return;
      case "betting":
        this.startNaming();
        return;
      case "naming":
        this.endNaming(false);
        return;
      case "judging":
        this.finish();
        return;
    }
  }

  /** Players in the game: everyone who hasn't left. */
  private present(): Player[] {
    return this.room!.players.filter((p) => !p.left);
  }

  /** The players sitting this face-off out, who are here to bet. */
  private watchers(): Player[] {
    const fo = this.room!.faceoff;
    const sched = this.room!.schedule[this.room!.index];
    if (!fo || !sched) return [];
    return this.present().filter((p) => p.connected && p.id !== sched.a && p.id !== sched.b);
  }

  private allBetsIn(): boolean {
    const fo = this.room!.faceoff!;
    return this.watchers().every((w) => w.id in fo.bets);
  }

  /** Answers sure to count: all of a listed category's, and an open one's on our list or ruled right. */
  private sure(): number {
    return this.room!.faceoff!.marks.filter((m) => m === true).length;
  }

  private maxBid(): number {
    const c = getCategory(this.room!.faceoff?.category ?? "");
    return (c && totalOf(c)) ?? OPEN_MAX_BID;
  }

  /** A message to one player. `miss`: their answer didn't count, so their phone buzzes. */
  private notify(ws: WebSocket, message: string, miss = false): void {
    try {
      ws.send(JSON.stringify({ type: "notice", message, ...(miss && { miss }) } satisfies ServerMessage));
    } catch {
      // Closing.
    }
  }

  private startGame(): void {
    const room = this.room!;
    room.players = room.players.filter((p) => !p.left);
    const players = [...room.players].sort((a, b) => a.joinedAt - b.joinedAt);
    room.schedule = scheduleFor(
      players.map((p) => p.id),
      room.settings.rounds,
    );
    // Categories not played in this room yet come first, in a random order; then the rest.
    const ids = CATEGORIES.map((c) => c.id);
    const fresh = shuffle(ids.filter((id) => !room.asked.includes(id)));
    const old = shuffle(ids.filter((id) => room.asked.includes(id)));
    room.categories = [...fresh, ...old].slice(0, room.schedule.length);
    room.asked = [...room.asked.filter((id) => !room.categories.includes(id)), ...room.categories].slice(-(ids.length - 1));
    for (const p of room.players) Object.assign(p, { score: 0, proved: 0, tried: 0, called: 0, bets: 0 });
    this.startFaceoff(0);
  }

  /** Face-off `index`: its intro, before the bidding. Face-offs with someone who's left are skipped. */
  private startFaceoff(index: number): void {
    const room = this.room!;
    const gone = (id: string) => !this.present().some((p) => p.id === id);
    while (index < room.schedule.length && (gone(room.schedule[index].a) || gone(room.schedule[index].b))) index++;
    if (index >= room.schedule.length || this.present().length < MIN_PLAYERS) {
      this.endGame();
      return;
    }
    room.index = index;
    room.phase = "intro";
    room.revealDone = false;
    room.faceoff = {
      category: room.categories[index],
      turn: room.schedule[index].a,
      bid: null,
      namer: null,
      caller: null,
      bets: {},
      named: [],
      namedIds: [],
      marks: [],
      judge: null,
      startsAt: null,
      deadline: Date.now() + INTRO_MS,
      endedAt: null,
      early: false,
      result: null,
    };
  }

  private passTurn(): void {
    const room = this.room!;
    const fo = room.faceoff!;
    const { a, b } = room.schedule[room.index];
    fo.turn = fo.turn === a ? b : a;
    fo.deadline = Date.now() + BID_SECONDS * 1000;
  }

  /** "Prove it!": the last bidder names them. First the bets, if anyone's sitting out to make one. */
  private callProve(caller: string): void {
    const room = this.room!;
    const fo = room.faceoff!;
    fo.caller = caller;
    fo.namer = fo.bid!.by;
    fo.turn = null;
    if (this.watchers().length) {
      room.phase = "betting";
      fo.deadline = Date.now() + BET_SECONDS * 1000;
    } else this.startNaming();
  }

  /** The 3-2-1, then naming them: answers count from `startsAt`. */
  private startNaming(): void {
    const room = this.room!;
    const fo = room.faceoff!;
    room.phase = "naming";
    // An open category's judge can rule on answers while they're named.
    if (!getCategory(fo.category)?.answers) fo.judge = this.pickJudge();
    fo.startsAt = Date.now() + COUNTDOWN_MS;
    fo.deadline = fo.startsAt + room.settings.minutes * 60_000;
  }

  /** Time's up, or enough named (`early`): a listed category's result, or an open one's judging. */
  private endNaming(early: boolean): void {
    const room = this.room!;
    const fo = room.faceoff!;
    fo.endedAt = Date.now();
    fo.early = early;
    // Nothing for a judge: a listed category, enough sure answers already, or none that aren't sure.
    if (this.sure() >= (fo.bid?.n ?? 0) || !fo.marks.includes(null)) {
      this.finish();
      return;
    }
    room.phase = "judging";
    fo.judge = this.pickJudge();
    fo.deadline = Date.now() + JUDGE_SECONDS * 1000;
  }

  /**
   * Who judges an open category: the host, unless they're the one naming; then someone sitting out, or with nobody
   * else, the one who called it.
   */
  private pickJudge(): string | null {
    const fo = this.room!.faceoff!;
    const host = this.effectiveHostId();
    const here = (id: string | null) => !!id && this.present().some((p) => p.id === id && p.connected);
    if (host && host !== fo.namer && here(host)) return host;
    return this.watchers()[0]?.id ?? fo.caller;
  }

  /** Score the face-off: the bid to whoever won it, and each bet won or lost. */
  private finish(): void {
    const room = this.room!;
    const fo = room.faceoff!;
    const category = getCategory(fo.category);
    const byId = (id: string | null) => room.players.find((p) => p.id === id);
    // Anything the judge hasn't decided (time ran out) counts; with no judging, only the sure ones do.
    const got = fo.marks.filter((m) => m === true || (m === null && room.phase === "judging")).length;
    const n = fo.bid?.n ?? 0;
    const made = got >= n;
    const namer = byId(fo.namer);
    const caller = byId(fo.caller);
    const winner = made ? namer : caller;
    if (winner) winner.score += n;
    if (namer) {
      namer.tried++;
      if (made) namer.proved++;
    }
    if (caller && !made) caller.called++;
    const bets: FaceoffResult["bets"] = [];
    for (const [playerId, makes] of Object.entries(fo.bets)) {
      const p = byId(playerId);
      if (makes === null || !p) continue;
      const points = makes === made ? BET_POINTS : -BET_POINTS;
      p.score += points;
      p.bets += points;
      bets.push({ playerId, makes, points });
    }
    fo.endedAt ??= Date.now();
    fo.deadline = null;
    fo.result = {
      made,
      got,
      winner: winner?.id ?? "",
      bets,
      missed: category?.answers?.filter((a) => !fo.namedIds.includes(a.id)).map((a) => a.name) ?? [],
      early: fo.early,
    };
    room.phase = "result";
    room.revealDone = false;
  }

  /** Someone left (or was removed): a face-off they're in can't go on, and they can't hold up the bets or the judging. */
  private afterLeaving(id: string): void {
    const room = this.room!;
    const fo = room.faceoff;
    if (room.phase === "lobby" || room.phase === "over" || !fo) return;
    const sched = room.schedule[room.index];
    if (this.present().length < MIN_PLAYERS) {
      this.endGame();
      return;
    }
    if (room.phase !== "result" && (sched.a === id || sched.b === id)) {
      this.startFaceoff(room.index + 1);
      return;
    }
    if (room.phase === "betting" && this.allBetsIn()) this.startNaming();
    if ((room.phase === "naming" || room.phase === "judging") && fo.judge === id) fo.judge = this.pickJudge();
  }

  private endGame(): void {
    const room = this.room!;
    room.phase = "over";
    if (room.faceoff) room.faceoff.deadline = null;
  }

  /**
   * The host, unless they've left or been away more than HOST_GRACE_MS: then the longest-standing connected player.
   * The host gets their controls back when they return.
   */
  private effectiveHostId(): string | null {
    const room = this.room!;
    const host = room.players.find((p) => p.id === room.hostId);
    if (host && !host.left && (host.connected || Date.now() - (host.awayAt ?? 0) < HOST_GRACE_MS)) return host.id;
    const stand = room.players.filter((p) => p.connected && !p.left).sort((a, b) => a.joinedAt - b.joinedAt)[0];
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
    if (TIMED.includes(room.phase) && room.faceoff?.deadline) times.push(room.faceoff.deadline);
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
    const fo = room.faceoff;
    const sched = room.schedule[room.index];
    const category = fo ? getCategory(fo.category) : undefined;
    const faceoff: Faceoff | null =
      fo && sched && category && room.phase !== "lobby"
        ? {
            index: room.index,
            count: room.schedule.length,
            round: Math.floor(room.index / Math.max(1, room.schedule.length / room.settings.rounds)),
            a: sched.a,
            b: sched.b,
            category: { id: category.id, title: category.title, total: totalOf(category) },
            turn: fo.turn,
            bid: fo.bid,
            maxBid: totalOf(category) ?? OPEN_MAX_BID,
            namer: fo.namer,
            caller: fo.caller,
            bets: Object.entries(fo.bets).map(([playerId, makes]) => ({ playerId, makes })),
            named: fo.named,
            marks: fo.marks,
            judge: fo.judge,
            startsAt: fo.startsAt,
            deadline: TIMED.includes(room.phase) ? fo.deadline : null,
            endedAt: fo.endedAt,
            result: fo.result,
          }
        : null;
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
          color: p.color,
          proved: p.proved,
          tried: p.tried,
          called: p.called,
          bets: p.bets,
        })),
      faceoff,
      schedule: room.phase === "lobby" ? [] : room.schedule,
      screens: this.screens(gone).length,
      revealDone: room.phase === "result" && !!room.revealDone,
    };
  }
}
