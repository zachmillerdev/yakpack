// D1 read replicas: reads can come from a copy of the database near the player instead of the main one (in the
// eastern US), which matters for players far from it. Writes always go to the main one.
//
// A copy can be a moment behind, so each browser carries a bookmark (a cookie) of the newest database state it has
// seen. Every request's queries run in a D1 session that starts from that bookmark, so a copy that's behind it is never
// used: you always see your own saves. Rooms save games themselves, so they send the bookmark over the WebSocket
// after saving (announceSaved), and the browser puts it in the same cookie (useRoomSocket).
import { BOOKMARK_COOKIE, bookmarkCookie, type SavedMessage } from "../src/lib/dbBookmark";
import type { Env } from "./env";

/** What D1's bookmarks look like. Anything else in the cookie is ignored, so a mangled one can't break requests. */
const BOOKMARK = /^[0-9a-f]{8}-[0-9a-f]{8}-[0-9a-f]{8}-[0-9a-f]{32}$/;

function readBookmark(request: Request): string | null {
  for (const part of (request.headers.get("cookie") ?? "").split(";")) {
    const [name, ...rest] = part.trim().split("=");
    if (name !== BOOKMARK_COOKIE) continue;
    const bookmark = rest.join("=");
    return BOOKMARK.test(bookmark) ? bookmark : null;
  }
  return null;
}

/** This request's database session: no older than the browser's bookmark, from anywhere if it has none. */
export function openSession(db: D1Database, request: Request): D1DatabaseSession {
  return db.withSession(readBookmark(request) ?? "first-unconstrained");
}

/** The response, plus the session's newest bookmark as a cookie when it moved on from the browser's. */
export function withBookmark(response: Response, session: D1DatabaseSession, request: Request): Response {
  const bookmark = session.getBookmark();
  // A WebSocket's 101 response can't be copied, and it has nothing to save anyway.
  if (!bookmark || bookmark === readBookmark(request) || response.status === 101) return response;
  const copy = new Response(response.body, response);
  copy.headers.append("set-cookie", bookmarkCookie(bookmark));
  return copy;
}

/**
 * For rooms: run `save` against the main database, then tell everyone in the room the bookmark it left, so the pages
 * they open next (like the results) already have the game.
 */
export async function announceSaved<T>(env: Env, sockets: WebSocket[], save: (env: Env) => Promise<T>): Promise<T> {
  const session = (env.DB as D1Database).withSession("first-primary");
  const result = await save({ ...env, DB: session });
  const bookmark = session.getBookmark();
  if (bookmark) {
    const message = JSON.stringify({ type: "saved", bookmark } satisfies SavedMessage);
    for (const ws of sockets) {
      try {
        ws.send(message);
      } catch {
        // The socket is closing.
      }
    }
  }
  return result;
}
