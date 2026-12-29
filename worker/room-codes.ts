// Opening rooms: a fresh code for a new room (POST /api/<game>/rooms), or, when a room switches to another game
// (src/lib/rooms/switch.ts), the same code in that game's rooms if it's free there.
import { CODE_ALPHABET, CODE_LENGTH } from "../src/lib/rooms/protocol";
import { ROOM_GAMES } from "../src/games/list";
import { isSwitchGame, type MovedMessage, type SwitchGame } from "../src/lib/rooms/switch";
import type { Env } from "./env";

/** Each switchable game's rooms. */
export function switchRooms(env: Env, game: SwitchGame): DurableObjectNamespace {
  return {
    slice: env.SLICE_ROOMS,
    ballpark: env.BALLPARK_ROOMS,
    dibs: env.DIBS_ROOMS,
    offside: env.OFFSIDE_ROOMS,
    wildcard: env.WILDCARD_ROOMS,
    betcha: env.BETCHA_ROOMS,
    hivemind: env.HIVEMIND_ROOMS,
  }[game];
}

function randomCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(CODE_LENGTH));
  return Array.from(bytes, (b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join("");
}

/**
 * Open a room, and return its code (or null if no code was free, which is very unlikely). `code`: try this one first.
 * `host`: the name of who'll be host once they join, even if someone else gets there first. `kicked`: who the host has
 * removed, by user id.
 */
export async function openRoom(
  rooms: DurableObjectNamespace,
  opts: { code?: string; host?: string; kicked?: string[] } = {},
): Promise<string | null> {
  for (let attempt = 0; attempt < 8; attempt++) {
    const code = attempt === 0 && opts.code ? opts.code : randomCode();
    const query = new URLSearchParams({ code, ...(opts.host ? { host: opts.host } : {}) });
    const res = await rooms
      .get(rooms.idFromName(code))
      .fetch(`https://room/init?${query}`, { method: "POST", body: JSON.stringify(opts.kicked ?? []) });
    if (res.ok) return code;
  }
  return null;
}

/**
 * A code that isn't in use, got ready for a room that may be about to be made with it. The first use of a code is slow
 * (most of a second), as Cloudflare checks the whole world for it: this is that first use. It doesn't make the room, so
 * someone else could still take it (openRoom then picks another).
 */
export async function readyCode(rooms: DurableObjectNamespace): Promise<string | null> {
  for (let attempt = 0; attempt < 3; attempt++) {
    const code = randomCode();
    const res = await rooms.get(rooms.idFromName(code)).fetch("https://room/open");
    if (res.status === 404) return code;
  }
  return null;
}

/** A room's answer to GET …/open: 204 if there's a room with friends here to join, else 404 (none, a daily, or moved). */
export function openResponse(room: { movedTo?: unknown; daily?: unknown } | null): Response {
  return new Response(null, { status: room && !room.movedTo && !room.daily ? 204 : 404 });
}

/**
 * Which game has an open room with this code (the home page's Join box), or null. A room that's switched games leaves
 * only a pointer behind, so at most one game answers.
 */
export async function findRoom(env: Env, code: string): Promise<SwitchGame | null> {
  const open = await Promise.all(
    ROOM_GAMES.map(async ({ slug: id }) => {
      const rooms = switchRooms(env, id);
      const res = await rooms.get(rooms.idFromName(code)).fetch("https://room/open");
      return res.status === 204 ? id : null;
    }),
  );
  return open.find((id) => id != null) ?? null;
}

/** The close code for a connection to a room that's moved to another game. */
export const MOVED = 4003;

/** Tell a connection where the room's gone, and close it. */
export function sendMoved(ws: WebSocket, moved: MovedMessage): void {
  try {
    ws.send(JSON.stringify(moved));
    ws.close(MOVED, "moved");
  } catch {
    // Already closing.
  }
}

/** Answer a connection to a room that's moved (someone late, or reconnecting): where it's gone. */
export function movedResponse(moved: MovedMessage): Response {
  const pair = new WebSocketPair();
  const [client, server] = [pair[0], pair[1]];
  server.accept();
  sendMoved(server, moved);
  return new Response(null, { status: 101, webSocket: client });
}

/**
 * The host's switchGame: open a room for `game` (with this room's code if it's free there, and the host kept as
 * host), then send everyone in this room, phones and TVs, over to it. Returns where the room went, or null if it couldn't move (the same game, not a game
 * it can switch to, or no code free).
 */
export async function moveRoom(
  env: Env,
  ctx: DurableObjectState,
  from: { game: SwitchGame; code: string; host: string; kicked?: string[] },
  game: unknown,
): Promise<MovedMessage | null> {
  if (!isSwitchGame(game) || game === from.game) return null;
  const code = await openRoom(switchRooms(env, game), { code: from.code, host: from.host, kicked: from.kicked });
  if (!code) return null;
  const moved: MovedMessage = { type: "moved", game, code, by: from.host };
  for (const ws of ctx.getWebSockets()) sendMoved(ws, moved);
  return moved;
}
