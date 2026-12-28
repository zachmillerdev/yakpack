// Sign in with Google, so a player's games, streaks and votes follow them across browsers and devices. Signing in is
// optional: everyone starts as a guest (session.ts), and signing in turns that guest into an account.
//
//   GET  /api/auth/google?return=/ballpark   Off to Google's sign-in page.
//   GET  /api/auth/google/callback           Back from Google: signs this browser in, then returns to the page.
//   POST /api/auth/signout                   Signs this browser out; it's a fresh guest from then on.
//   POST /api/auth/delete                    Deletes the account (deleteAccount).
//
// The round trip is the standard OAuth "authorization code" flow, with a one-time `state` (so nobody can send a browser
// back here with someone else's sign-in) and PKCE, both kept in a short-lived cookie. The token comes straight from
// Google over HTTPS, so its contents can be trusted without checking its signature (OpenID Connect allows this for
// tokens fetched directly from the token endpoint); its audience, issuer and expiry are still checked.
//
// When Google says who someone is:
// - a Google account seen before: this browser signs in as that user. If it was playing as a guest, the guest's games,
//   plays and votes move into the account first (mergeStatements), so nothing's lost;
// - a new Google account: the guest this browser was playing as becomes the account, with everything it already had.
//   (A browser signed in as another account gets a new user instead.)
import type { Env } from "./env";
import { json } from "./http";
import { mergeFriends } from "./friends";
import { currentUser, endSession, forgetCachedSession, newId, newSession, type User } from "./session";

const GOOGLE_AUTH = "https://accounts.google.com/o/oauth2/v2/auth";
const GOOGLE_TOKEN = "https://oauth2.googleapis.com/token";
const ISSUERS = ["accounts.google.com", "https://accounts.google.com"];

/** The cookie holding the sign-in round trip's state, PKCE verifier and where to go back to. */
const FLOW_COOKIE = "yak_signin";
const FLOW_MINUTES = 10;

const base64url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");

const redirect = (location: string, cookies: string[] = []) => {
  const headers = new Headers({ location, "cache-control": "no-store" });
  for (const c of cookies) headers.append("set-cookie", c);
  return new Response(null, { status: 302, headers });
};

/**
 * A page on this site to go back to: only a path here, never another site. Read the way a browser would, since "/\x.com"
 * and "/.//x.com" both start like a path here but lead to x.com.
 */
function safeReturn(path: string | null): string {
  const here = "https://here.invalid";
  if (!path?.startsWith("/") || !URL.canParse(path, here)) return "/";
  const { origin, pathname, search } = new URL(path, here);
  return origin === here && !pathname.startsWith("//") && !pathname.startsWith("/api/") ? pathname + search : "/";
}

function readFlow(request: Request): { state: string; verifier: string; back: string } | null {
  for (const part of (request.headers.get("cookie") ?? "").split(";")) {
    const [name, ...rest] = part.trim().split("=");
    if (name !== FLOW_COOKIE) continue;
    try {
      const flow = JSON.parse(decodeURIComponent(rest.join("="))) as { state?: unknown; verifier?: unknown; back?: unknown };
      if (typeof flow.state === "string" && typeof flow.verifier === "string" && typeof flow.back === "string") {
        return { state: flow.state, verifier: flow.verifier, back: safeReturn(flow.back) };
      }
    } catch {
      return null;
    }
  }
  return null;
}

const flowCookie = (value: string, maxAge: number) =>
  `${FLOW_COOKIE}=${value}; Path=/api/auth; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=Lax`;

/**
 * Where Google sends the browser back to: this site's callback, on whichever address it's being used at. Locally,
 * `wrangler dev` rewrites the address to the live domain, so `.dev.vars` sets SITE_ORIGIN to http://localhost:8787.
 */
const callbackUrl = (url: URL, env: Env) => `${env.SITE_ORIGIN ?? url.origin}/api/auth/google/callback`;

/** GET /api/auth/google: off to Google. */
export async function startGoogle(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) return new Response("Sign-in isn't set up", { status: 503 });
  const state = newId("st", 16);
  const verifier = base64url(crypto.getRandomValues(new Uint8Array(32)));
  const challenge = base64url(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier))));
  const google = new URL(GOOGLE_AUTH);
  google.search = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID,
    redirect_uri: callbackUrl(url, env),
    response_type: "code",
    scope: "openid email profile",
    state,
    code_challenge: challenge,
    code_challenge_method: "S256",
    prompt: "select_account",
  }).toString();
  const flow = encodeURIComponent(JSON.stringify({ state, verifier, back: safeReturn(url.searchParams.get("return")) }));
  return redirect(google.toString(), [flowCookie(flow, FLOW_MINUTES * 60)]);
}

/** What Google's sign-in token says about the person. */
interface GoogleClaims {
  sub: string;
  email?: string;
  email_verified?: boolean;
  name?: string;
  given_name?: string;
  aud: string;
  iss: string;
  exp: number;
}

/** The person Google signed in, from the token endpoint's reply to `code`, or null if anything's off. */
async function exchange(env: Env, url: URL, code: string, verifier: string): Promise<GoogleClaims | null> {
  const res = await fetch(GOOGLE_TOKEN, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: env.GOOGLE_CLIENT_ID!,
      client_secret: env.GOOGLE_CLIENT_SECRET!,
      redirect_uri: callbackUrl(url, env),
      grant_type: "authorization_code",
      code_verifier: verifier,
    }),
  });
  if (!res.ok) {
    console.error("Google token exchange failed", res.status, await res.text());
    return null;
  }
  const { id_token: idToken } = (await res.json()) as { id_token?: string };
  const payload = idToken?.split(".")[1];
  if (!payload) return null;
  const text = atob(payload.replace(/-/g, "+").replace(/_/g, "/"));
  const claims = JSON.parse(new TextDecoder().decode(Uint8Array.from(text, (c) => c.charCodeAt(0)))) as GoogleClaims;
  const ok = claims.aud === env.GOOGLE_CLIENT_ID && ISSUERS.includes(claims.iss) && claims.exp * 1000 > Date.now() && !!claims.sub;
  return ok ? claims : null;
}

/** GET /api/auth/google/callback: back from Google. Signs this browser in, then goes back to where it was. */
export async function finishGoogle(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const flow = readFlow(request);
  const clear = flowCookie("", 0);
  const back = (failed = false) => {
    const to = new URL(flow?.back ?? "/", url.origin);
    if (failed) to.searchParams.set("signin", "failed");
    return `${to.pathname}${to.search}`;
  };
  // Cancelled on Google's page: back where they were, nothing changed.
  if (url.searchParams.get("error")) return redirect(back(), [clear]);
  const code = url.searchParams.get("code");
  if (!flow || !code || url.searchParams.get("state") !== flow.state || !env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) {
    return redirect(back(true), [clear]);
  }
  let claims: GoogleClaims | null;
  try {
    claims = await exchange(env, url, code, flow.verifier);
  } catch (err) {
    console.error("Google sign-in failed", err);
    claims = null;
  }
  if (!claims) return redirect(back(true), [clear]);

  let setCookie: string | null;
  try {
    setCookie = await signIn(request, env, claims);
  } catch (err) {
    console.error("Couldn't save a Google sign-in", err);
    return redirect(back(true), [clear]);
  }
  // Who this browser's session is may have changed (a guest became an account), so it's read fresh next time.
  await forgetCachedSession(request);
  return redirect(back(), setCookie ? [clear, setCookie] : [clear]);
}

/**
 * Sign this browser in as the Google account in `claims` (see the top of this file). Returns the Set-Cookie header for a
 * new session, or null when the browser's current session already belongs to the account.
 */
async function signIn(request: Request, env: Env, claims: GoogleClaims): Promise<string | null> {
  const db = env.DB;
  // Fresh, not cached: who this browser is decides what signing in does.
  const current: User | null = await currentUser(request, env, { fresh: true });
  const name = claims.given_name ?? claims.name ?? null;
  const email = claims.email && claims.email_verified !== false ? claims.email : null;
  const known = await db.prepare("SELECT id FROM users WHERE google_sub = ?").bind(claims.sub).first<string>("id");

  // An email saved with another Google account has changed hands since: it's this one's now (no two users share one).
  const freeEmail = db.prepare("UPDATE users SET email = NULL WHERE email = ? AND google_sub IS NOT ?").bind(email, claims.sub);

  if (known) {
    if (current?.id === known) return null;
    const session = await newSession(env, known);
    // A guest's games come along; another account's stay with it.
    const merge = current && !current.account ? mergeStatements(env, current.id, known) : [];
    await db.batch([
      ...merge,
      freeEmail,
      db.prepare("UPDATE users SET account_name = ?, email = COALESCE(?, email) WHERE id = ?").bind(name, email, known),
      session.statement,
    ]);
    return session.setCookie;
  }

  // A new Google account: the guest this browser is playing as becomes it, keeping its session.
  if (current && !current.account) {
    await db.batch([
      freeEmail,
      db.prepare("UPDATE users SET google_sub = ?, email = ?, account_name = ? WHERE id = ?").bind(claims.sub, email, name, current.id),
    ]);
    return null;
  }
  // No guest yet, or signed in as someone else: a new user for this account.
  const id = newId("u");
  const now = Date.now();
  const session = await newSession(env, id);
  await db.batch([
    freeEmail,
    db
      .prepare("INSERT INTO users (id, google_sub, email, account_name, created_at, last_seen_at) VALUES (?, ?, ?, ?, ?, ?)")
      .bind(id, claims.sub, email, name, now, now),
    session.statement,
  ]);
  return session.setCookie;
}

/**
 * Move everything one user has (`from`, a guest) to another (`to`): games, Daily plays, votes, Think Twice progress, Her name lists and friends.
 * Where both have the same thing (the same day's Daily, say), `to`'s stays. `from` then points to `to`
 * (users.merged_into), so its old sessions sign in as `to`. Foreign keys are checked at the end of the transaction,
 * since a game's players and guesses move one table at a time.
 */
export function mergeStatements(env: Env, from: string, to: string): D1PreparedStatement[] {
  const db = env.DB;
  const move = (table: string) => [
    db.prepare(`UPDATE OR IGNORE ${table} SET user_id = ? WHERE user_id = ?`).bind(to, from),
    db.prepare(`DELETE FROM ${table} WHERE user_id = ?`).bind(from),
  ];
  return [
    db.prepare("PRAGMA defer_foreign_keys = on"),
    ...move("game_players"),
    ...move("ballpark_guesses"),
    ...move("daily_plays"),
    ...move("category_votes"),
    ...move("think_twice_progress"),
    ...move("her_name_named"),
    ...mergeFriends(env, from, to),
    db.prepare("UPDATE users SET merged_into = ? WHERE id = ?").bind(to, from),
  ];
}

/**
 * POST /api/auth/delete: delete the account this browser is signed in to, and everything only it has: its Google
 * details, sessions, Daily games, scores, votes, lists and friends. Games with friends stay for the friends, under the name typed
 * in the room. Its user row stays too, emptied: those games point to it, and so may one being played right now.
 */
export async function deleteAccount(request: Request, env: Env): Promise<Response> {
  if (request.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  const user = await currentUser(request, env, { fresh: true });
  if (!user?.account) return json({ error: "not_signed_in" }, 401);
  const db = env.DB;
  const mine = (sql: string) => db.prepare(sql).bind(user.id);
  await db.batch([
    db.prepare("PRAGMA defer_foreign_keys = on"),
    // A Daily has one player, so its whole game goes (its players and guesses with it).
    mine("DELETE FROM games WHERE id IN (SELECT game_id FROM daily_plays WHERE user_id = ?)"),
    ...["daily_plays", "category_votes", "think_twice_progress", "her_name_named", "sessions"].map((table) =>
      mine(`DELETE FROM ${table} WHERE user_id = ?`),
    ),
    mine("DELETE FROM friendships WHERE from_user = ?1 OR to_user = ?1"),
    mine("DELETE FROM playing WHERE user_id = ?"),
    // Guests that became part of it (mergeStatements) have nothing left but their sessions, which sign in as it.
    mine("DELETE FROM users WHERE merged_into = ?"),
    mine("UPDATE users SET google_sub = NULL, email = NULL, account_name = NULL, display_name = NULL, hide_playing = 0 WHERE id = ?"),
  ]);
  return json({ ok: true }, 200, { "set-cookie": await endSession(request, env) });
}
