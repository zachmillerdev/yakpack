// The database bookmark cookie: the newest database state this browser has seen, so the Worker never reads from a
// copy of the database that's behind it (worker/db.ts). The Worker sets it, and so do rooms' "saved" messages.

export const BOOKMARK_COOKIE = "yak_db";

/** The message a room sends after saving to the database. */
export interface SavedMessage {
  type: "saved";
  bookmark: string;
}

/** Long enough for any visit; an old bookmark is harmless (every copy is newer). Not HttpOnly: the page sets it too. */
export function bookmarkCookie(bookmark: string): string {
  return `${BOOKMARK_COOKIE}=${bookmark}; Path=/; Max-Age=${24 * 60 * 60}; Secure; SameSite=Lax`;
}
