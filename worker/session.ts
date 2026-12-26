// Who is this visitor? A browser gets a guest user the first time it saves something (POST /api/me, which the app
// calls before its first save), and a cookie that identifies it from then on. Just looking around makes no one, so
// visits that never save (most of them, bots included) cost the database nothing. The cookie holds a random secret token; the database stores only the
// token's SHA-256 hash, so someone who reads the database still can't sign in as anyone.
import type { Env } from "./env";
import { overLimit } from "./http";
import { memo } from "./memo";

const COOKIE = "yak_session";

/** The header the Worker uses to tell a room which user a WebSocket belongs to. Never trusted from browsers. */
export const USER_HEADER = "x-yak-user-id";
const SESSION_DAYS = 365;
const DAY_MS = 24 * 60 * 60 * 1000;

export interface User {
  id: string;
  displayName: string | null;
  /** Set when the user is signed in with Google (auth.ts); null for a guest. */
  account: { googleSub: string; name: string | null; email: string | null } | null;
  /** When they were last here (users.last_seen_at), if read with them. */
  lastSeenAt?: number;
}

/** A random id with a readable prefix, like "u_k3j9…". */
export function newId(prefix: string, bytes = 12): string {
  const raw = crypto.getRandomValues(new Uint8Array(bytes));
  // base64url: letters, digits, - and _, safe in URLs and cookies.
  const text = btoa(String.fromCharCode(...raw))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
  return `${prefix}_${text}`;
}

export async function sha256(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

function readCookie(request: Request): string | null {
  const header = request.headers.get("cookie") ?? "";
  for (const part of header.split(";")) {
    const [name, ...rest] = part.trim().split("=");
    if (name === COOKIE) return rest.join("=") || null;
  }
  return null;
}

function sessionCookie(token: string): string {
  return `${COOKIE}=${token}; Path=/; Max-Age=${SESSION_DAYS * 24 * 60 * 60}; HttpOnly; Secure; SameSite=Lax`;
}

interface UserRow {
  id: string;
  display_name: string | null;
  merged_into: string | null;
  google_sub: string | null;
  account_name: string | null;
  email: string | null;
  last_seen_at: number;
}

const USER_COLUMNS = "u.id, u.display_name, u.merged_into, u.google_sub, u.account_name, u.email, u.last_seen_at";

const toUser = (row: UserRow): User => ({
  id: row.id,
  displayName: row.display_name,
  account: row.google_sub ? { googleSub: row.google_sub, name: row.account_name, email: row.email } : null,
  lastSeenAt: row.last_seen_at,
});

/**
 * Who each session is, kept a minute per Worker instance: nearly every request starts by asking, and it rarely
 * changes. Signing out drops it here (endSession) and deletes the cookie, so it can't be used after. `fresh` skips it,
 * for GET /api/me, which shows your name and account.
 */
const sessionCache = memo<{ user: User; expiresAt: number }>(60_000, 5_000);

/** The signed-in user for this request, or null if there's no valid session cookie. */
export async function currentUser(request: Request, env: Env, { fresh = false } = {}): Promise<User | null> {
  const token = readCookie(request);
  if (!token) return null;
  const hash = await sha256(token);
  const now = Date.now();
  const cached = sessionCache.get(hash);
  if (cached && !fresh && cached.expiresAt > now) return cached.user;
  const session = await env.DB.prepare(
    `SELECT ${USER_COLUMNS}, s.expires_at
       FROM sessions s JOIN users u ON u.id = s.user_id
      WHERE s.token_hash = ? AND s.expires_at > ?`,
  )
    .bind(hash, now)
    .first<UserRow & { expires_at: number }>();
  if (!session) {
    sessionCache.delete(hash);
    return null;
  }

  // Keep active visitors signed in: push the expiry back once it's within 30 days.
  let expiresAt = session.expires_at;
  if (expiresAt - now < 30 * DAY_MS) {
    expiresAt = now + SESSION_DAYS * DAY_MS;
    await later(env, env.DB.prepare("UPDATE sessions SET expires_at = ? WHERE token_hash = ?").bind(expiresAt, hash).run());
  }

  // A guest that was merged into another account follows the merge (at most a few hops).
  let user: UserRow = session;
  for (let hops = 0; user.merged_into && hops < 5; hops++) {
    const next: UserRow | null = await env.DB.prepare(`SELECT ${USER_COLUMNS} FROM users u WHERE u.id = ?`)
      .bind(user.merged_into)
      .first<UserRow>();
    if (!next) break;
    user = next;
  }
  const found = toUser(user);
  sessionCache.set(hash, { user: found, expiresAt });
  return found;
}

/**
 * The visitor's user, creating a guest user and session if they don't have one yet. When a new session is
 * created, `setCookie` is the Set-Cookie header to send back.
 */
export async function getOrCreateUser(request: Request, env: Env): Promise<{ user: User; setCookie?: string } | "rate_limited"> {
  const existing = await currentUser(request, env, { fresh: true });
  if (existing) return { user: existing };

  if (await overLimit(env.USER_LIMITER, request)) return "rate_limited";

  const userId = newId("u");
  const now = Date.now();
  const session = await newSession(env, userId);
  // batch() runs both statements in one transaction: either both rows exist or neither does.
  await env.DB.batch([
    env.DB.prepare("INSERT INTO users (id, created_at, last_seen_at) VALUES (?, ?, ?)").bind(userId, now, now),
    session.statement,
  ]);
  return { user: { id: userId, displayName: null, account: null }, setCookie: session.setCookie };
}

/** A new session for a user, signed in on this browser: the row to save, and the Set-Cookie header to send. */
export async function newSession(env: Env, userId: string): Promise<{ statement: D1PreparedStatement; setCookie: string }> {
  const now = Date.now();
  const token = newId("s", 32);
  const statement = env.DB.prepare("INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)").bind(
    await sha256(token),
    userId,
    now,
    now + SESSION_DAYS * DAY_MS,
  );
  return { statement, setCookie: sessionCookie(token) };
}

/** End this browser's session (signing out): its row goes, and the Set-Cookie header that clears the cookie. */
export async function endSession(request: Request, env: Env): Promise<string> {
  const token = readCookie(request);
  if (token) {
    const hash = await sha256(token);
    sessionCache.delete(hash);
    await env.DB.prepare("DELETE FROM sessions WHERE token_hash = ?").bind(hash).run();
  }
  return `${COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax`;
}

/** A write nobody needs to wait for: done after the response is sent when it can be, else right away. */
export async function later(env: Env, work: Promise<unknown>): Promise<void> {
  if (env.later) env.later(work);
  else await work;
}

/** Nightly: delete the sessions that have run out (nothing accepts them any more). */
export async function deleteExpiredSessions(env: Env): Promise<void> {
  await env.DB.prepare("DELETE FROM sessions WHERE expires_at <= ?").bind(Date.now()).run();
}

/** Drop this browser's session from the cache, after signing in changes who it is. */
export async function forgetCachedSession(request: Request): Promise<void> {
  const token = readCookie(request);
  if (token) sessionCache.delete(await sha256(token));
}

/** Record that a user was here today: a write at most once a day each, since nothing needs it closer than that. */
export async function touchUser(env: Env, user: User): Promise<void> {
  if (user.lastSeenAt != null && Date.now() - user.lastSeenAt < DAY_MS) return;
  await env.DB.prepare("UPDATE users SET last_seen_at = ? WHERE id = ?").bind(Date.now(), user.id).run();
}
