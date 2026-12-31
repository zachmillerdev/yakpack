// The one Durable Object behind every room, whatever the game: one instance for each room code, and one for each person's
// play of a Daily that's played in a room. It keeps what outlasts a game (what's stored, who's connected, who friends can
// see here), and hands everything else to the game that's on: room-server.ts, and each game's <game>-room.ts. When the
// host switches games, the room stays, with everyone in it, and only the game changes.
//
// Rooms use WebSocket hibernation: an idle one is dropped from memory, and made again from what it stored when it wakes.
import { DurableObject } from "cloudflare:workers";
import { ROOM_GAMES, type RoomGameSlug } from "../src/games/list";
import { PING, PONG } from "../src/lib/rooms/heartbeat";
import { BallparkRoom } from "./ballpark-room";
import { BetchaRoom } from "./betcha-room";
import { DibsRoom } from "./dibs-room";
import type { Env } from "./env";
import { savePlaying, type Here } from "./friends";
import { HerNameRoom } from "./her-name-room";
import { HivemindRoom } from "./hivemind-room";
import { OffsideRoom } from "./offside-room";
import { GAME_HEADER, openResponse, refuse } from "./room-codes";
import type { RoomPlayer, RoomServer, RoomState } from "./room-server";
import { SliceRoom } from "./slice-room";
import { WildcardRoom } from "./wildcard-room";

const GAMES = {
  slice: SliceRoom,
  ballpark: BallparkRoom,
  dibs: DibsRoom,
  offside: OffsideRoom,
  wildcard: WildcardRoom,
  betcha: BetchaRoom,
  hivemind: HivemindRoom,
  "her-name": HerNameRoom,
} satisfies Record<RoomGameSlug, unknown>;

/** Any game's room, as this file sees it. */
type AnyGame = RoomServer<RoomPlayer, RoomState<RoomPlayer>, { type: string }>;

export class Room extends DurableObject<Env> {
  /** The game that's on. Null until the room's made. */
  game: AnyGame | null = null;
  /** Who the database has as playing here, and what (listPlayers), as saved under "here". */
  private here: { game: RoomGameSlug; players: Here } | null = null;
  /** The last of listPlayers' writes, so each waits for the one before. */
  private listing: Promise<void> = Promise.resolve();

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    // Browsers ping now and then to check their connection. Cloudflare answers by itself, without waking the room (or
    // billing for it).
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair(PING, PONG));
    ctx.blockConcurrencyWhile(async () => {
      const room = await ctx.storage.get<RoomState<RoomPlayer>>("room");
      if (room) {
        this.game = this.play(room.game);
        this.game.room = room;
      }
      this.here = (await ctx.storage.get<{ game: RoomGameSlug; players: Here }>("here")) ?? null;
    });
  }

  private play(game: RoomGameSlug): AnyGame {
    return new GAMES[game](this.ctx, this.env, this) as unknown as AnyGame;
  }

  async fetch(request: Request): Promise<Response> {
    const { pathname } = new URL(request.url);
    // Set by the Worker (room-codes.ts, room-routes.ts, daily-routes.ts): the game a room's being made for, or the page's.
    const asked = ROOM_GAMES.find((g) => g.slug === request.headers.get(GAME_HEADER))?.slug;
    const open = !!this.game?.room;
    if (pathname === "/open") return openResponse(this.game?.room ?? null);
    if (pathname === "/init" || pathname === "/daily") {
      if (!asked) return new Response("Which game?", { status: 400 });
      if (pathname === "/init" && open) return new Response("taken", { status: 409 });
      if (!open) this.game = this.play(asked);
    } else if (!open) {
      return request.headers.get("Upgrade") ? refuse("no_room") : new Response(null, { status: 404 });
    }
    return this.game!.fetch(request, asked);
  }

  async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer): Promise<void> {
    // (Not what was still on its way from a page that's just been sent to another game's.)
    if (ws.readyState === WebSocket.OPEN) await this.game?.webSocketMessage(ws, raw);
  }

  async webSocketClose(ws: WebSocket): Promise<void> {
    await this.game?.disconnected(ws);
  }

  async webSocketError(ws: WebSocket): Promise<void> {
    await this.game?.disconnected(ws);
  }

  async alarm(): Promise<void> {
    await this.game?.alarm();
  }

  // ── For the game that's on ───────────────────────────────────────────────
  /** Switch to another game, with everyone here. `by`: who switched. False if it takes fewer players than there are. */
  async switchGame(to: RoomGameSlug, by: string): Promise<boolean> {
    const next = this.play(to);
    if (!next.takeOver(this.game!, by)) return false;
    this.game = next;
    await next.sendEveryoneHere();
    return true;
  }

  /** Keep the database's list of who's playing where in step with who's here. A game never stops for it. */
  listPlayers(game: RoomGameSlug, code: string, now: Here): Promise<void> {
    this.listing = this.listing.then(async () => {
      const last = this.here;
      const before = last?.game === game ? last.players : {};
      const users = Object.keys(now);
      const switched = last && last.game !== game && Object.keys(last.players).length > 0;
      if (!switched && users.length === Object.keys(before).length && users.every((u) => before[u] === now[u])) return;
      try {
        if (switched) await savePlaying(this.env, last.game, code, last.players, {});
        await savePlaying(this.env, game, code, before, now);
        this.here = { game, players: now };
        // (Not once the room's been deleted, which this may come after.)
        if (this.game?.room) await this.ctx.storage.put("here", this.here);
      } catch (err) {
        // The next change tries again.
        console.error("Couldn't save who's playing", err);
      }
    });
    return this.listing;
  }
}
