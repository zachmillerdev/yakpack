// Finding and making rooms by their code (POST /api/<game>/rooms, GET /api/rooms/<code>), and the answers a room gives a
// browser that can't join it. The room itself: room.ts.
import type { RoomGameSlug } from "../src/games/list";
import { CODE_ALPHABET, CODE_LENGTH, type RoomJoinError } from "../src/lib/rooms/protocol";
import type { MovedMessage } from "../src/lib/rooms/switch";
import type { Env } from "./env";

/** The header the Worker uses to tell a room which game it's for: the one to make it with, or whose page is joining. */
export const GAME_HEADER = "x-yak-game";

export const roomByCode = (env: Env, code: string): DurableObjectStub => env.ROOMS.get(env.ROOMS.idFromName(code));

function randomCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(CODE_LENGTH));
  return Array.from(bytes, (b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join("");
}

/** Make a room, and return its code (or null if no code was free, which is very unlikely). `code`: try this one first. */
export async function openRoom(env: Env, game: RoomGameSlug, code = randomCode()): Promise<string | null> {
  for (let attempt = 0; attempt < 8; attempt++) {
    const res = await roomByCode(env, code).fetch(`https://room/init?code=${code}`, { method: "POST", headers: { [GAME_HEADER]: game } });
    if (res.ok) return code;
    code = randomCode();
  }
  return null;
}

/**
 * A code that isn't in use, got ready for a room that may be about to be made with it. The first use of a code is slow
 * (most of a second), as Cloudflare checks the whole world for it: this is that first use. It doesn't make the room, so
 * someone else could still take it (openRoom then picks another).
 */
export async function readyCode(env: Env): Promise<string | null> {
  for (let attempt = 0; attempt < 3; attempt++) {
    const code = randomCode();
    if (!(await findRoom(env, code))) return code;
  }
  return null;
}

/** A room's answer to GET /open: its game if there's a room with friends here to join, else 404 (none, or a Daily). */
export function openResponse(room: { game: RoomGameSlug; daily?: unknown } | null): Response {
  return room && !room.daily ? Response.json({ game: room.game }) : new Response(null, { status: 404 });
}

/** Which game the open room with this code is on (the home page's Join box), or null if there isn't one. */
export async function findRoom(env: Env, code: string): Promise<RoomGameSlug | null> {
  const res = await roomByCode(env, code).fetch("https://room/open");
  return res.ok ? ((await res.json()) as { game: RoomGameSlug }).game : null;
}

/** Accept a connection only to tell it something and close it: a browser can't read why a handshake was refused. */
function answerSocket(tell: (server: WebSocket) => void): Response {
  const { 0: client, 1: server } = new WebSocketPair();
  server.accept();
  tell(server);
  return new Response(null, { status: 101, webSocket: client });
}

/** Turn a connection away, saying why. */
export const refuse = (error: RoomJoinError): Response =>
  answerSocket((server) => {
    server.send(JSON.stringify({ type: "error", error }));
    server.close(4000, error);
  });

/** The close code for a connection that's been sent to another game's page. */
const MOVED = 4003;

/** Tell a connection which game's page to go to, and close it. */
export function sendMoved(ws: WebSocket, moved: MovedMessage): void {
  try {
    ws.send(JSON.stringify(moved));
    ws.close(MOVED, "moved");
  } catch {
    // Already closing.
  }
}

/** Answer a connection from another game's page than the room's. */
export const movedResponse = (moved: MovedMessage): Response => answerSocket((server) => sendMoved(server, moved));
