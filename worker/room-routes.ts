// The addresses of every game's rooms (docs/rooms.md): making one, joining one, and finding which game a code is for. The
// rooms themselves are Durable Objects: room-server.ts and each game's <game>-room.ts.
import { ROOM_GAMES, slugPattern, type RoomGameSlug } from "../src/games/list";
import { CODE_PATTERN } from "../src/lib/rooms/protocol";
import type { Env } from "./env";
import { json, overLimit } from "./http";
import { findRoom, openRoom, readyCode, switchRooms } from "./room-codes";
import { USER_HEADER, currentUser } from "./session";

const NEW_ROOM_PATH = new RegExp(`^/api/${slugPattern(ROOM_GAMES)}/rooms$`);
const READY_PATH = new RegExp(`^/api/${slugPattern(ROOM_GAMES)}/rooms/ready$`);
const JOIN_ROOM_PATH = new RegExp(`^/api/${slugPattern(ROOM_GAMES)}/rooms/([A-Za-z]+)/ws$`);

/** Create a room with a fresh code, or the one the browser got ready (`?code=`) if it's still free. Retries a few times in the unlikely case a code is already in use. */
async function createRoom(request: Request, env: Env, rooms: DurableObjectNamespace): Promise<Response> {
  if (request.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  if (await overLimit(env.ROOM_LIMITER, request)) return json({ error: "rate_limited" }, 429);
  const ready = new URL(request.url).searchParams.get("code") ?? "";
  const code = await openRoom(rooms, CODE_PATTERN.test(ready) ? { code: ready } : {});
  return code ? json({ code }) : json({ error: "no_code_available" }, 503);
}

/** The answer for a room's address (see the list in index.ts), or null if it isn't one. */
export async function roomRoutes(request: Request, env: Env, pathname: string): Promise<Response | null> {
  const lookup = pathname.match(/^\/api\/rooms\/([A-Za-z]+)$/);
  if (lookup) {
    // Codes are short, so without a limit someone could try them all to find open rooms.
    if (await overLimit(env.LOOKUP_LIMITER, request, "find:")) return json({ error: "rate_limited" }, 429);
    const code = lookup[1].toUpperCase();
    const game = CODE_PATTERN.test(code) ? await findRoom(env, code) : null;
    return game ? json({ game, code }) : json({ error: "no_room" }, 404);
  }

  const create = pathname.match(NEW_ROOM_PATH);
  if (create) return createRoom(request, env, switchRooms(env, create[1] as RoomGameSlug));

  const ready = pathname.match(READY_PATH);
  if (ready) {
    if (request.method !== "POST") return json({ error: "method_not_allowed" }, 405);
    if (await overLimit(env.LOOKUP_LIMITER, request, "ready:")) return json({ error: "rate_limited" }, 429);
    const code = await readyCode(switchRooms(env, ready[1] as RoomGameSlug));
    return code ? json({ code }) : json({ error: "no_code_available" }, 503);
  }

  const join = pathname.match(JOIN_ROOM_PATH);
  if (join) {
    const code = join[2].toUpperCase();
    if (!CODE_PATTERN.test(code)) return json({ error: "no_room" }, 404);
    // (Together, so joining, and coming back after a drop, is quicker.)
    const [tooMany, user] = await Promise.all([overLimit(env.LOOKUP_LIMITER, request, "join:"), currentUser(request, env)]);
    if (tooMany) return json({ error: "rate_limited" }, 429);
    const rooms = switchRooms(env, join[1] as RoomGameSlug);
    const room = rooms.get(rooms.idFromName(code));
    // Tell the room who this is, so it can save their games to their history. The header is set here, never
    // passed through from the browser, so nobody can claim to be someone else.
    const headers = new Headers(request.headers);
    headers.delete(USER_HEADER);
    if (user) headers.set(USER_HEADER, user.id);
    return room.fetch(new Request(request, { headers }));
  }

  return null;
}
