// What every game's room does the same way. Each room code maps to one instance of a game's Durable Object (BallparkRoom,
// SliceRoom…), which extends this and adds its own rules: its settings, its messages, its clock and what everyone sees.
// This looks after the rest: opening, joining and coming back, names and colours, who's the host, renaming, removing and
// leaving, the ready check before each game, TVs, moving to another game, and deleting a room nobody's in.
//
// Rooms use WebSocket hibernation: state is saved to storage and reloaded when the room wakes, so an idle room costs
// nothing. So everything that matters is in `room` (saved as it is under "room"): a field kept only on the class is
// forgotten when the room sleeps. Rooms already open when a new version goes live carry on with the state they have, so a
// new field has to be optional, and an old one can't change its meaning.
//
// worker/rooms.test.ts checks all of this on every game.
import { DurableObject } from "cloudflare:workers";
import type { RoomGameSlug } from "../src/games/list";
import { PING, PONG } from "../src/lib/rooms/heartbeat";
import { defaultName, isDefaultName } from "../src/lib/rooms/names";
import { cleanName, MIN_PLAYERS, type ReadyCheck, type RoomJoinError, type SharedMessage } from "../src/lib/rooms/protocol";
import type { MovedMessage } from "../src/lib/rooms/switch";
import type { Env } from "./env";
import { savePlaying, type Here } from "./friends";
import { moveRoom, movedResponse, openResponse } from "./room-codes";
import { announceSaved } from "./db";
import { acceptScreen, dropSilentScreens, nextScreenCheck, SCREEN } from "./screens";
import { USER_HEADER } from "./session";

/** A player, as the room keeps them. Games add their own fields. */
export interface RoomPlayer {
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
  /** Their colour, from 0 (Ballpark and Offside rooms from before colours have none). */
  color?: number;
}

/** The state every room has. Games add their own fields. */
export interface RoomState<P extends RoomPlayer> {
  code: string;
  createdAt: number;
  phase: string;
  /** The host, even while they're away: see effectiveHostId for who has the controls. */
  hostId: string | null;
  players: P[];
  /** When the last player disconnected; the room is deleted after it's been empty for a while. */
  emptySince: number | null;
  /** When the game that's on (or the last one) started. */
  startedAt?: number;
  /** The saved game's id, once it's saved. */
  gameId?: string | null;
  /** A TV has finished playing the reveal (see tvPhase). */
  revealDone?: boolean;
  /**
   * Set for a Daily played in a room (Slice's and Ballpark's): one person's play of one day, kept until they finish (it's
   * never deleted before it's saved).
   */
  daily?: { day: string; number: number; userId: string };
  /** Set when the room opens to switch from another game: the name of that room's host, who's host here too. */
  reservedHost?: string | null;
  /** Once the host has moved the room to another game: where it went. Anyone connecting is sent there. */
  movedTo?: MovedMessage | null;
  /** Between games: the players who've said they're ready for the next one. */
  ready?: string[];
  /** Everyone's ready: when the countdown ends and the game starts. */
  startingAt?: number | null;
  /** The users the host has removed: friends' lists don't offer them this room (they can still use the code). */
  kicked?: string[];
  /** The game's settings. When they change, everyone has to say they're ready again. */
  settings?: object;
}

/** What a room says about itself to the Worker (friends.ts). Never sent to a browser: it has user ids. */
export interface RoomLook {
  lobby: boolean;
  max: number;
  /** `here`: connected right now. */
  players: { id: string; name: string; userId?: string; here: boolean; left: boolean }[];
  kicked: string[];
}

/** What a new room starts with; the game adds the rest (newRoom). */
export type NewRoom = Pick<RoomState<never>, "code" | "createdAt" | "hostId" | "players" | "emptySince" | "reservedHost">;

/** A message that's the game's own, not one every room understands. */
export type GameMessage<M> = Exclude<M, SharedMessage>;

/** Who a message is from. */
export interface From<P> {
  player: P;
  /** They have the host's controls. */
  isHost: boolean;
  ws: WebSocket;
}

export type Joined<P> = { player: P } | { error: RoomJoinError };

/** An empty room is deleted after this long. */
const EMPTY_ROOM_TTL_MS = 30 * 60 * 1000;
/** A room that was created but never joined is deleted after this long. */
const UNUSED_ROOM_TTL_MS = 10 * 60 * 1000;
/** How long the host can be away (a locked phone, a blip) before someone else gets the host's controls. */
const HOST_GRACE_MS = 60 * 1000;
/** How long the spot of someone who dropped out is kept for their own browser, before their name alone gets it back. */
const SEAT_HELD_MS = 30 * 1000;
/** How long the ready check, or a round, still waits for someone who drops out (they may only be refreshing). */
const DROPPED_WAIT_MS = 5 * 1000;
/** The 3-2-1 once everyone's ready. */
const READY_COUNTDOWN_MS = 3 * 1000;
/** The phases between games, in any game: the lobby, and the final scores. */
const BETWEEN_GAMES = ["lobby", "finished", "over"];

/** An alarm can come a moment early: this close to a deadline counts as past it. */
const EARLY_MS = 50;

/** Whether a deadline has passed. */
export const isDue = (deadline: number | null | undefined, now = Date.now()): boolean => !!deadline && now >= deadline - EARLY_MS;

/**
 * The players a finished game is saved for: one per user, since a user can only appear once in a game (two tabs of one
 * browser are the same user, so only the first is saved).
 */
export function onePerUser<P extends RoomPlayer>(players: P[]): (P & { userId: string })[] {
  const seen = new Set<string>();
  return players.filter((p): p is P & { userId: string } => !!p.userId && !seen.has(p.userId) && !!seen.add(p.userId));
}

/** `P`, `R`, `M`: the game's player, room state and browser messages. */
export abstract class RoomServer<P extends RoomPlayer, R extends RoomState<P>, M extends { type: string }> extends DurableObject<Env> {
  protected room: R | null = null;
  /** Who the database has as playing here (listPlayers), as saved under "here". */
  private here: Here = {};
  /** The finished games being saved now, by when they started (saveFinished). */
  private saving = new Set<number | undefined>();
  /** The last of listPlayers' writes, so each waits for the one before. */
  private listing: Promise<void> = Promise.resolve();

  // ── What each game fills in ──────────────────────────────────────────────
  protected abstract readonly game: RoomGameSlug;
  protected abstract readonly maxPlayers: number;
  /** The phase whose reveal a TV plays, telling the room once it's done (`revealDone`). Null if the room needn't know. */
  protected readonly tvPhase: R["phase"] | null = null;
  /** Whether the room is deleted as soon as the last player leaves with Leave room, instead of after a while. */
  protected readonly deletedOnceAllLeave: boolean = false;
  /** How many players the game needs to start. */
  protected readonly minPlayers: number = MIN_PLAYERS;
  /** Whether the game opens with a 3-2-1 of its own, so there's none once everyone's ready. */
  protected readonly ownCountdown: boolean = false;

  protected abstract newRoom(base: NewRoom): R;
  protected abstract newPlayer(base: RoomPlayer & { color: number }): P;
  /** Start a game with whoever's here: from the lobby, or another one straight after the last. */
  protected abstract startGame(): void;
  /**
   * One of the game's own messages, from `player`. Return false when nothing changed (not allowed, too late), so the room
   * isn't saved and sent to everyone again.
   */
  protected abstract onMessage(msg: GameMessage<M>, from: From<P>): boolean;
  /** What everyone sees, or with `viewFor`, each player. `gone`: a TV's connection that's just closed. */
  protected abstract view(gone?: WebSocket): object;
  /** When the room should next wake for the game: its deadlines. */
  protected abstract deadlines(): (number | null | undefined)[];
  /** The room woke up: act on whichever of the game's deadlines are due (isDue). */
  protected abstract onWake(): void;

  // ── What a game can add ──────────────────────────────────────────────────
  /** For a game where players see different things (Ballpark's own guess). A TV's `playerId` is empty. */
  protected viewFor(gone?: WebSocket): (playerId: string) => object {
    const view = this.view(gone);
    return () => view;
  }
  /** Someone new has joined. */
  protected onJoined(_player: P): void {}
  /** Someone has come back. `wasEmpty`: nobody was here. */
  protected onBack(_player: P, _wasEmpty: boolean): void {}
  /** How long a host who drops out keeps the controls. */
  protected hostGraceMs(): number {
    return HOST_GRACE_MS;
  }
  /** Someone's connection dropped (they may only be refreshing). */
  protected onAway(_player: P): void {}
  /** Someone left mid-game (their spot's kept, `left`), or was removed from the room altogether. */
  protected onGone(_id: string): void {}
  /** After every message or deadline that changed something: save the game if it's just ended, say (saveFinished). */
  protected settle(): void {}
  /** Joining a Daily played in a room (only the Worker can ask: see daily-routes.ts). */
  protected async joinDaily(_url: URL, _name: string, _userId?: string): Promise<Joined<P>> {
    return { error: "no_room" };
  }
  /** Leave room, in a Daily (after pauseDaily). */
  protected onLeaveDaily(_player: P): void {}

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    // Browsers ping now and then to check their connection. Cloudflare answers by itself, without waking the room (or
    // billing for it).
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair(PING, PONG));
    ctx.blockConcurrencyWhile(async () => {
      this.room = (await ctx.storage.get<R>("room")) ?? null;
      this.here = (await ctx.storage.get<Here>("here")) ?? {};
    });
  }

  // ── HTTP: open the room, or upgrade to a WebSocket to join it ─────────────
  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    // Is there a room here to join? (The home page's Join box asks every game's rooms: findRoom in room-codes.ts.)
    if (url.pathname === "/open") return openResponse(this.room);
    // For friends (friends.ts): who's here, and passing on a message to some of them.
    if (url.pathname === "/look") return this.look();
    if (url.pathname === "/tell") {
      const { to, message } = (await request.json()) as { to: string[]; message: object };
      for (const id of to) for (const ws of this.ctx.getWebSockets(id)) this.tell(ws, message);
      return new Response("ok");
    }
    if (url.pathname.endsWith("/init") && request.method === "POST") {
      // (A room that's moved to another game is free again: switching back keeps the code.)
      if (this.room && !this.room.movedTo) return new Response("taken", { status: 409 });
      this.room = this.newRoom({
        code: url.searchParams.get("code") ?? "",
        reservedHost: url.searchParams.get("host"),
        createdAt: Date.now(),
        hostId: null,
        players: [],
        emptySince: Date.now(),
      });
      const kicked = (await request.json().catch(() => [])) as string[];
      if (kicked.length) this.room.kicked = kicked;
      await this.save();
      return new Response("ok");
    }
    if (request.headers.get("Upgrade")?.toLowerCase() !== "websocket") return new Response("Expected a WebSocket", { status: 426 });
    // The host moved the room to another game: send whoever this is there.
    if (this.room?.movedTo) return movedResponse(this.room.movedTo);

    const pair = new WebSocketPair();
    const [client, server] = [pair[0], pair[1]];
    const answer = new Response(null, { status: 101, webSocket: client });
    const daily = url.pathname.endsWith("/daily");
    // A TV showing the room (see /tv): not a player, it just gets every update. Not a Daily: that's one person's own game.
    if (url.searchParams.get("screen") === "1" && !daily) {
      if (!this.room || this.room.daily) return this.refuse(server, "no_room", answer);
      acceptScreen(this.ctx, server);
      // Everyone hears about it: phones leave the reveal and the room's sounds to the TV.
      this.broadcast();
      await this.save(); // (To check on it now and then.)
      return answer;
    }

    const name = cleanName(url.searchParams.get("name") ?? "");
    const userId = request.headers.get(USER_HEADER) ?? undefined;
    const joined = daily ? await this.joinDaily(url, name, userId) : this.join(name, url.searchParams.get("token") ?? "", userId);
    if ("error" in joined) return this.refuse(server, joined.error, answer);
    const { player } = joined;
    // A reconnect replaces the player's old connection.
    for (const ws of this.ctx.getWebSockets(player.id)) ws.close(4001, "replaced");
    this.ctx.acceptWebSocket(server, [player.id]);
    server.send(JSON.stringify({ type: "welcome", playerId: player.id, token: player.token }));
    this.broadcast();
    await this.save();
    return answer;
  }

  /** Accept, explain, and close: a browser can't read the reason from a refused WebSocket handshake. */
  private refuse(server: WebSocket, error: RoomJoinError, answer: Response): Response {
    server.accept();
    server.send(JSON.stringify({ type: "error", error }));
    server.close(4000, error);
    return answer;
  }

  protected join(name: string, token: string, userId?: string): Joined<P> {
    const room = this.room;
    if (!room) return { error: "no_room" };
    const wasEmpty = !room.players.some((p) => p.connected);
    const back = (player: P): Joined<P> => {
      player.connected = true;
      player.awayAt = undefined;
      player.left = false;
      room.emptySince = null;
      this.onBack(player, wasEmpty);
      this.checkReady();
      return { player };
    };

    // Reconnecting with the secret token: welcome back, whatever's going on.
    const returning = token ? room.players.find((p) => p.token === token) : undefined;
    if (returning) {
      returning.userId ??= userId;
      return back(returning);
    }
    // No name picked: a default one ("Shy Yak"), which they can change in the lobby. The same browser connecting again,
    // before its welcome arrived or after leaving, gets the one it was given (the same-name check below takes it over).
    const newName = () => defaultName(room.players.map((p) => p.name));
    const unnamed = userId ? room.players.find((p) => p.userId === userId && isDefaultName(p.name) && (!name || p.left)) : undefined;
    if (!name) name = unnamed?.name ?? newName();
    const sameName = room.players.find((p) => p.name.toLowerCase() === name.toLowerCase());
    // The same browser joining again without its token: a second connection made before the first one's welcome arrived
    // (React does this in development), a cleared ticket, or another tab. It's the same person, so they get their spot.
    if (sameName && userId && sameName.userId === userId) return back(sameName);
    // Someone who left (or dropped out a while ago) coming back under the same name, maybe on another device: their spot
    // back, points and all, with a new token so the two devices don't keep taking it from each other. Not straight after
    // they drop out: their own phone is probably about to be back, and this might be someone else.
    if (sameName && !sameName.connected && (sameName.left || Date.now() - (sameName.awayAt ?? 0) >= SEAT_HELD_MS)) {
      sameName.token = crypto.randomUUID();
      sameName.userId = userId ?? sameName.userId;
      return back(sameName);
    }

    // They left with a default name, and picked one to come back: their spot, under the new name.
    if (unnamed?.left) {
      if (!sameName) unnamed.name = name;
      return back(unnamed);
    }

    // Someone here already has that name: a default one instead, to change in the lobby.
    if (sameName) name = newName();
    // Players who left mid-game don't take up a place.
    // In a room switched from another game, that room's host is host here too, even if someone else got here first. They're
    // kept a place for a while, if this game takes fewer players.
    const isReserved = !!room.reservedHost && name.toLowerCase() === room.reservedHost.toLowerCase();
    const kept = room.reservedHost && !isReserved && Date.now() - room.createdAt < SEAT_HELD_MS ? 1 : 0;
    if (room.players.filter((p) => !p.left).length + kept >= this.maxPlayers) return { error: "room_full" };
    const player = this.addPlayer(name, userId);
    if (isReserved) {
      room.hostId = player.id;
      room.reservedHost = null;
    } else room.hostId ??= player.id;
    room.emptySince = null;
    this.onJoined(player);
    this.checkReady();
    return { player };
  }

  protected addPlayer(name: string, userId?: string): P {
    const player = this.newPlayer({
      id: crypto.randomUUID(),
      name,
      token: crypto.randomUUID(),
      joinedAt: Date.now(),
      score: 0,
      connected: true,
      userId,
      color: this.freeColor(),
    });
    this.room!.players.push(player);
    return player;
  }

  /** A colour nobody's had, or once they've all been used, one nobody who's still in the room has. */
  private freeColor(): number {
    const { players } = this.room!;
    const colors = [...Array(this.maxPlayers).keys()];
    return (
      colors.find((c) => !players.some((p) => p.color === c)) ?? colors.find((c) => !players.some((p) => !p.left && p.color === c)) ?? 0
    );
  }

  // ── Messages ─────────────────────────────────────────────────────────────
  async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer): Promise<void> {
    const room = this.room;
    if (!room) return;
    let msg: M | SharedMessage;
    try {
      msg = JSON.parse(typeof raw === "string" ? raw : new TextDecoder().decode(raw)) as M | SharedMessage;
    } catch {
      return;
    }
    const id = this.ctx.getTags(ws)[0];
    // A TV says one thing: it has finished playing the reveal. The phones waiting for it move on together.
    if (id === SCREEN) {
      if (msg?.type !== "revealDone" || !this.tvPhase || room.phase !== this.tvPhase || room.revealDone) return;
      room.revealDone = true;
      this.broadcast();
      await this.save();
      return;
    }
    const player = room.players.find((p) => p.id === id);
    if (!player || !msg) return;
    const ok = await this.handle(msg, player, ws);
    // After everyone's been told, so the player's screen has the change (or not) by the time it hears how it went.
    const seq = (msg as { seq?: unknown }).seq;
    if (typeof seq === "number") this.tell(ws, { type: "done", seq, ok });
    // Last: see save.
    if (ok) await this.save();
  }

  /** Act on a player's message, and tell everyone (it's still to be saved). False if it changed nothing (not allowed, too late). */
  private async handle(msg: M | SharedMessage, player: P, ws: WebSocket): Promise<boolean> {
    const room = this.room!;
    const isHost = this.effectiveHostId() === player.id;
    const setUp = () => JSON.stringify([room.phase, room.settings]);
    const before = setUp();
    const changed = isShared(msg)
      ? await this.onSharedMessage(msg, player, isHost, ws)
      : this.onMessage(msg as GameMessage<M>, { player, isHost, ws });
    if (!changed) return false;
    // Another game than the one they said they were ready for: the settings changed, or it's back to the lobby.
    if (setUp() !== before) this.clearReady();
    this.settle();
    this.broadcast();
    return true;
  }

  private async onSharedMessage(msg: SharedMessage, player: P, isHost: boolean, ws: WebSocket): Promise<boolean> {
    const room = this.room!;
    if (msg.type === "leave") return this.leave(player, ws);
    // A Daily has nobody else in it, and its name is your own.
    if (room.daily) return false;
    switch (msg.type) {
      case "rename": {
        if (room.phase !== "lobby") return false;
        const name = cleanName(typeof msg.name === "string" ? msg.name : "");
        if (!name || room.players.some((p) => p.id !== player.id && p.name.toLowerCase() === name.toLowerCase())) return false;
        player.name = name;
        return true;
      }
      case "ready": {
        if (!this.betweenGames()) return false;
        const others = (room.ready ?? []).filter((id) => id !== player.id);
        room.ready = msg.ready ? [...others, player.id] : others;
        this.checkReady();
        return true;
      }
      case "kick": {
        const target = room.players.find((p) => p.id === msg.playerId);
        if (!isHost || !target || target.id === player.id) return false;
        for (const s of this.ctx.getWebSockets(target.id)) this.kick(s);
        if (target.userId) room.kicked = [...new Set([...(room.kicked ?? []), target.userId])];
        this.removePlayer(target);
        return true;
      }
      case "dropScreens":
        if (!isHost) return false;
        for (const s of this.screens()) this.kick(s);
        return true;
      case "switchGame": {
        if (!isHost || room.phase !== "lobby") return false;
        const from = { game: this.game, code: room.code, host: player.name, kicked: room.kicked };
        const moved = await moveRoom(this.env, this.ctx, from, msg.game);
        if (!moved) return false;
        room.movedTo = moved;
        await this.save();
        return false; // Everyone's been sent there.
      }
    }
  }

  private kick(ws: WebSocket): void {
    ws.send(JSON.stringify({ type: "error", error: "kicked" }));
    ws.close(4002, "kicked");
  }

  private async leave(player: P, ws: WebSocket): Promise<boolean> {
    const room = this.room!;
    if (room.daily) {
      // A Daily waits for you.
      this.pauseDaily(player);
      this.onLeaveDaily(player);
      this.settle();
      await this.save();
      ws.close(1000, "left");
      return false;
    }
    if (room.phase === "lobby") this.removePlayer(player);
    // Mid-game, keep their points in case they come back (see join).
    else this.markLeft(player);
    ws.close(1000, "left");
    // The last one out: there's nothing to come back to, so delete the room now instead of letting it expire. (A dropped
    // connection still keeps the room for a while, in case they're only refreshing. So does a TV.)
    if (this.deletedOnceAllLeave && !room.players.some((p) => p.connected) && !this.screens().length) {
      this.settle();
      await this.destroy();
      return false;
    }
    return true;
  }

  /** Take someone out of the room altogether. */
  protected removePlayer(player: P): void {
    const room = this.room!;
    room.players = room.players.filter((p) => p.id !== player.id);
    this.afterGone(player.id);
  }

  /** Someone's gone mid-game, with their spot kept. */
  protected markLeft(player: P): void {
    player.connected = false;
    player.left = true;
    this.afterGone(player.id);
  }

  private afterGone(id: string): void {
    const room = this.room!;
    // The next player is host for good (someone who only dropped out gets the controls back: effectiveHostId).
    if (room.hostId === id) room.hostId = this.effectiveHostId();
    if (!room.players.some((p) => p.connected)) room.emptySince = Date.now();
    room.ready = room.ready?.filter((r) => r !== id);
    this.onGone(id);
    this.checkReady();
  }

  // ── The ready check: a game starts once everyone here has said they're ready ──
  protected betweenGames(): boolean {
    return !this.room!.daily && BETWEEN_GAMES.includes(this.room!.phase);
  }

  /** How long a countdown lasts: `ms`, or shorter in the end-to-end tests. */
  protected countdown(ms: number): number {
    return Number(this.env.ROOM_COUNTDOWN_MS) || ms;
  }

  private clearReady(): void {
    this.room!.ready = [];
    this.room!.startingAt = null;
  }

  /** Who hasn't said they're ready: everyone here, and anyone who's only just dropped out. */
  private notReady(): P[] {
    const room = this.room!;
    return this.waitedFor((p) => !!room.ready?.includes(p.id));
  }

  /**
   * Start the game if everyone's ready, after a 3-2-1; or stop the 3-2-1 if they no longer are (someone joined, say).
   */
  private checkReady(): void {
    const room = this.room!;
    if (!this.betweenGames()) return;
    if (this.notReady().length) {
      room.startingAt = null;
      return;
    }
    // Too few to play (nobody plays alone). Whoever's left says they're ready again when someone joins.
    if (this.active().length < this.minPlayers) return this.clearReady();
    if (!this.ownCountdown && !isDue(room.startingAt)) {
      room.startingAt ??= Date.now() + this.countdown(READY_COUNTDOWN_MS);
      return;
    }
    this.clearReady();
    this.startGame();
  }

  /** When to look at the ready check again: the 3-2-1's end, or when it stops waiting for someone who dropped out. */
  private readyDeadlines(): (number | null | undefined)[] {
    if (!this.betweenGames()) return [];
    return [this.room!.startingAt, ...this.notReady().map((p) => (p.connected ? null : p.awayAt! + DROPPED_WAIT_MS))];
  }

  /** The ready check as everyone sees it. Null during a game, and in a Daily. */
  protected readyCheck(): ReadyCheck | null {
    if (!this.betweenGames()) return null;
    const room = this.room!;
    return {
      ready: this.active()
        .filter((p) => room.ready?.includes(p.id))
        .map((p) => p.id),
      waiting: this.notReady().map((p) => p.id),
      min: this.minPlayers,
      startsAt: room.startingAt ?? null,
    };
  }

  // ── Dropped connections, deadlines and cleanup ───────────────────────────
  async webSocketClose(ws: WebSocket): Promise<void> {
    await this.handleDisconnect(ws);
  }

  async webSocketError(ws: WebSocket): Promise<void> {
    await this.handleDisconnect(ws);
  }

  private async handleDisconnect(ws: WebSocket): Promise<void> {
    const id = this.ctx.getTags(ws)[0];
    if (id === SCREEN) {
      this.broadcast(ws);
      return;
    }
    const room = this.room;
    const player = room?.players.find((p) => p.id === id);
    if (!room || !player) return;
    // Still connected through another tab or a newer connection?
    if (this.ctx.getWebSockets(id).some((s) => s !== ws && s.readyState === WebSocket.OPEN)) return;
    if (room.daily) {
      this.pauseDaily(player);
      await this.save();
      return;
    }
    // Keep their spot and score so they can come back.
    player.connected = false;
    player.awayAt = Date.now();
    if (!room.players.some((p) => p.connected)) room.emptySince = Date.now();
    this.onAway(player);
    this.checkReady();
    this.broadcast();
    await this.save();
  }

  /** A Daily's player is gone. The clock they were on keeps running (see the game's onWake), then the game waits for them. */
  protected pauseDaily(player: P): void {
    player.connected = false;
    this.room!.emptySince = Date.now();
  }

  /** A deadline, a TV to check on, a host who's been away too long, or the room has been empty long enough to delete. */
  async alarm(): Promise<void> {
    const room = this.room;
    if (!room) return;
    // A TV that stopped pinging (switched off, say) is gone.
    dropSilentScreens(this.ctx);
    // A TV is showing the room (maybe one that made it, see /tv): it's kept for whoever joins, until the TV goes.
    if (room.emptySince && this.screens().length) room.emptySince = Date.now();
    if (!room.players.some((p) => p.connected) && isDue(this.deleteAt())) {
      await this.destroy();
      return;
    }
    this.onWake();
    this.checkReady();
    this.settle();
    this.broadcast();
    await this.save();
  }

  /** When an empty room is deleted. A Daily only once it's saved (its results then come from the database). */
  private deleteAt(): number | null {
    const room = this.room!;
    if (!room.emptySince || (room.daily && !room.gameId)) return null;
    return room.emptySince + (room.players.length ? EMPTY_ROOM_TTL_MS : UNUSED_ROOM_TTL_MS);
  }

  /** Delete the room and everything stored for it. Its code then works like one that was never used. */
  protected async destroy(): Promise<void> {
    const code = this.room?.code;
    this.room = null;
    if (code) await this.listPlayers(code, {});
    await this.ctx.storage.deleteAlarm();
    await this.ctx.storage.deleteAll();
  }

  /**
   * Save the room, and set when it next wakes. After telling everyone, never before: Cloudflare holds back what a room
   * sends until everything it had already written is safely stored, which would add about 20 ms to every tap. (Nor does
   * the next message wait for this one: `allowUnconfirmed`. A crash in those few milliseconds would lose one tap.)
   */
  protected async save(): Promise<void> {
    const room = this.room;
    if (!room) return;
    await this.ctx.storage.put("room", room, { allowUnconfirmed: true });
    const host = room.players.find((p) => p.id === room.hostId);
    const hostGone = host && !host.connected && host.awayAt ? host.awayAt + this.hostGraceMs() : 0;
    const times = [
      ...this.deadlines(),
      ...this.readyDeadlines(),
      hostGone > Date.now() ? hostGone : null,
      this.deleteAt(),
      this.screens().length ? nextScreenCheck() : null,
    ].filter((t): t is number => !!t);
    if (times.length) await this.ctx.storage.setAlarm(Math.min(...times), { allowUnconfirmed: true });
    else await this.ctx.storage.deleteAlarm({ allowUnconfirmed: true });
    // Nobody waits for it.
    this.ctx.waitUntil(this.listPlayers(room.code, this.playersHere()));
  }

  /**
   * Save the game that's just finished to the database, with nobody waiting for it: everyone sees the final scores at
   * once, then hears the saved game's id. `save` has to read the room before it first waits, as the next game may start
   * meanwhile. If it fails, that's logged, and the game carries on.
   */
  protected saveFinished(save: (env: Env) => Promise<string>): void {
    const room = this.room!;
    const { startedAt } = room;
    if (this.saving.has(startedAt)) return;
    this.saving.add(startedAt);
    const work = async () => {
      try {
        const gameId = await announceSaved(this.env, this.ctx.getWebSockets(), save);
        // The room's been deleted, or is on another game.
        if (this.room !== room || room.startedAt !== startedAt) return;
        room.gameId = gameId;
        this.broadcast();
        await this.save();
      } catch (err) {
        console.error(`Couldn't save a ${this.game} game`, err);
      } finally {
        this.saving.delete(startedAt);
      }
    };
    this.ctx.waitUntil(work());
  }

  // ── For friends (friends.ts) ─────────────────────────────────────────────
  private look(): Response {
    const room = this.room;
    if (!room || room.movedTo || room.daily) return new Response(null, { status: 404 });
    const look: RoomLook = {
      lobby: room.phase === "lobby",
      max: this.maxPlayers,
      players: room.players.map((p) => ({ id: p.id, name: p.name, userId: p.userId, here: p.connected, left: !!p.left })),
      kicked: room.kicked ?? [],
    };
    return Response.json(look);
  }

  /** The users whose friends can join them here. Nobody in a Daily, or once the room's moved to another game. */
  private playersHere(): Here {
    const room = this.room!;
    if (room.daily || room.movedTo) return {};
    return Object.fromEntries(onePerUser(this.active()).map((p) => [p.userId, p.name]));
  }

  /** Keep the database's list of who's playing where in step with who's here. A game never stops for it. */
  private listPlayers(code: string, now: Here): Promise<void> {
    this.listing = this.listing.then(async () => {
      const before = this.here;
      const users = Object.keys(now);
      if (users.length === Object.keys(before).length && users.every((u) => before[u] === now[u])) return;
      try {
        await savePlaying(this.env, this.game, code, before, now);
        this.here = now;
        // (Not once the room's been deleted, which this may come after.)
        if (this.room) await this.ctx.storage.put("here", now);
      } catch (err) {
        // The next change tries again.
        console.error("Couldn't save who's playing", err);
      }
    });
    return this.listing;
  }

  // ── Who's here, and telling them ─────────────────────────────────────────
  /** The TVs showing the room, apart from `gone` (one that's just closed). */
  protected screens(gone?: WebSocket): WebSocket[] {
    return this.ctx.getWebSockets(SCREEN).filter((ws) => ws !== gone && ws.readyState === WebSocket.OPEN);
  }

  /** The players taking part: everyone who's here (someone who's away doesn't hold the others up). */
  protected active(): P[] {
    return this.room!.players.filter((p) => !p.left && p.connected);
  }

  /** Who isn't done yet: everyone here, and anyone who's only just dropped out. */
  protected waitedFor(done: (player: P) => boolean): P[] {
    const here = (p: P) => p.connected || (!!p.awayAt && !isDue(p.awayAt + DROPPED_WAIT_MS));
    return this.room!.players.filter((p) => !p.left && here(p) && !done(p));
  }

  /** Whether a round can end before its clock: someone's here, and there's nobody left to wait for. */
  protected allDone(done: (player: P) => boolean): boolean {
    return this.active().length > 0 && !this.waitedFor(done).length;
  }

  /** When to look at `allDone` again, if only people who've dropped out are holding it up. Goes in the game's `deadlines`. */
  protected allDoneAt(done: (player: P) => boolean): number | null {
    const waiting = this.waitedFor(done);
    if (!this.active().length || waiting.some((p) => p.connected)) return null;
    return Math.max(Date.now(), ...waiting.map((p) => p.awayAt! + DROPPED_WAIT_MS));
  }

  /**
   * The host, unless they've left or been away more than hostGraceMs: then the longest-standing connected player.
   * A host who was only away gets their controls back when they return.
   */
  protected effectiveHostId(): string | null {
    const room = this.room!;
    const host = room.players.find((p) => p.id === room.hostId);
    if (host && !host.left && (host.connected || Date.now() - (host.awayAt ?? 0) < this.hostGraceMs())) return host.id;
    const stand = this.active().sort((a, b) => a.joinedAt - b.joinedAt)[0];
    return stand?.id ?? host?.id ?? null;
  }

  /** Send everyone the room as it is now: each player as themselves, each TV as nobody (`you` is empty). */
  protected broadcast(gone?: WebSocket): void {
    const room = this.room;
    if (!room) return;
    const viewFor = this.viewFor(gone);
    for (const ws of this.ctx.getWebSockets()) {
      if (ws === gone) continue;
      const tag = this.ctx.getTags(ws)[0];
      const you = tag === SCREEN ? "" : tag;
      if (you && !room.players.some((p) => p.id === you)) continue;
      this.tell(ws, { type: "state", room: viewFor(you), you, now: Date.now() });
    }
  }

  /** Send one connection a message. */
  protected tell(ws: WebSocket, message: object): void {
    try {
      ws.send(JSON.stringify(message));
    } catch {
      // It's closing; its close handler tidies up.
    }
  }
}

const SHARED: Record<SharedMessage["type"], true> = {
  rename: true,
  ready: true,
  kick: true,
  dropScreens: true,
  switchGame: true,
  leave: true,
};
const isShared = (msg: { type: string }): msg is SharedMessage => Object.hasOwn(SHARED, msg.type);
