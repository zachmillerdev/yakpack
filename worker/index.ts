// Yak Pack server, at yakpack.fun. Cloudflare serves the built React app (dist/) directly; this Worker handles
// /api/* and the pages' link previews:
//   POST /api/grade                       Think Twice: grades an answer with the Claude API (grade.ts)
//   POST /api/:game/rooms                 Creates a room and returns its code (room-routes.ts)
//   POST /api/:game/rooms/ready           Gets a code ready for a room about to be made, so making it is quick
//   GET  /api/:game/rooms/:code/ws        Joins a room (WebSocket), handled by the game's Durable Object
//   GET  /api/daily                       Today's daily in every game, whether you've played each, and your streak
//   GET  /api/upcoming                    The coming dailies, for the nightly run (upcoming.ts)
//   GET  /api/rooms/:code                 Which game has an open room with this code: {game} (the home page's Join box)
//   GET  /api/:game/daily                 Today's daily, your play of it, and your streak (daily-routes.ts)
//   GET  /api/:game/daily/leftovers       Every earlier daily, newest first, with your plays
//   GET  /api/:game/daily/:day/results    Your result for one day's daily, with everyone's score counts
//   GET  /api/:game/daily/:day/ws         Play one day's daily (WebSocket): your own one-player room (Slice and Ballpark)
//   POST /api/her-name/…                  Her name's roll call and "Name them all" list (her-name.ts)
//   POST /api/dibs/daily/:day/…           Dibs' Daily: start it, then save the words you found (dibs.ts)
//   GET  /api/dibs/stats                  Dibs: your games with friends, and how often you came 1st, 2nd and 3rd
//   POST /api/offside/daily/:day/…        Offside's Daily: start it, then save your team (offside.ts)
//   POST /api/wildcard/daily/:day/…       Wildcard's Daily hand: start it, then save it (wildcard.ts)
//   GET  /api/me                          Who you are, or null if no one yet. POST makes you a guest first (user and session cookie)
//   GET  /api/auth/google                 Sign in with Google (auth.ts); /api/auth/google/callback is Google's way back
//   POST /api/auth/signout                Sign out: this browser is a fresh guest from then on
//   POST /api/auth/delete                 Delete the account and what only it has
//   GET  /api/me/games?type=ballpark      Your finished games of one kind, newest first
//   GET  /api/games/:id                   One finished game's full results (the shareable results page)
//   GET  /api/me/votes?type=slice         Your likes and dislikes on one game's categories
//   GET  /api/friends                     Your friends, friend requests, and the rooms your friends are in (friends.ts)
//   POST /api/friends/visible             Whether friends can see when you're playing: {visible}
//   POST /api/friends/:id                 {action}: accept, decline, cancel or remove one
//   GET  /api/friends/room/:game/:code    Who's a friend in the room you're in. POST {playerId, action} asks or answers one
//   POST /api/errors                      A page's crash, for the logs, and Claude if it's a new kind (errors.ts)
//   POST /api/votes                       Like or dislike a category, once: {type, categoryId, vote}
// A nightly scheduled run (see `scheduled` below and [triggers] in wrangler.toml) picks the coming week of each daily.
import type { Me } from "../src/lib/apiTypes";
import type { Bindings, Env } from "./env";
import { json, overLimit } from "./http";
import { grade } from "./grade";
import { DAILY_PATH, dailyRoutes, homeDailies, pickComingDays } from "./daily-routes";
import { roomRoutes } from "./room-routes";
import { gameResult, myGames } from "./history";
import { currentUser, deleteExpiredSessions, endSession, getOrCreateUser, later, touchUser, type User } from "./session";
import { openSession, withBookmark } from "./db";
import { deleteAccount, finishGoogle, startGoogle } from "./auth";
import { clearStalePlaying, friendsRoutes } from "./friends";
import { castVote, myVotes } from "./votes";
import { servePage } from "./previews";
import { reportError } from "./errors";
import { upcoming } from "./upcoming";
import { herNameRoutes } from "./her-name";
import { wildcardRoutes } from "./wildcard";
import { dibsRoutes } from "./dibs";
import { offsideRoutes } from "./offside";

export { BallparkRoom } from "./ballpark-room";
export { SliceRoom } from "./slice-room";
export { DibsRoom } from "./dibs-room";
export { OffsideRoom } from "./offside-room";
export { BetchaRoom } from "./betcha-room";
export { HivemindRoom } from "./hivemind-room";
export { WildcardRoom } from "./wildcard-room";

/**
 * GET /api/me: who you are, or null without a session (it makes no one). POST /api/me: the same, making you a guest
 * first if you aren't anyone yet; the app calls it before its first save.
 */
async function me(request: Request, env: Env): Promise<Response> {
  let user: User | null;
  let setCookie: string | undefined;
  if (request.method === "GET") user = await currentUser(request, env, { fresh: true });
  else if (request.method === "POST") {
    const result = await getOrCreateUser(request, env);
    if (result === "rate_limited") return json({ error: "rate_limited" }, 429);
    ({ user, setCookie } = result);
  } else return json({ error: "method_not_allowed" }, 405);
  if (!user) return json(null);
  if (!setCookie) await later(env, touchUser(env, user));
  const { account } = user;
  const body: Me = {
    id: user.id,
    displayName: user.displayName,
    account: account ? { name: account.name, email: account.email } : null,
  };
  return json(body, 200, setCookie ? { "set-cookie": setCookie } : {});
}

export default {
  /**
   * Nightly: make sure each game's daily for today and the next week is picked (and Her name's Woman of the day), and
   * clear out old sessions, and players left in rooms that are gone.
   */
  async scheduled(_controller: ScheduledController, env: Env, ctx: ExecutionContext): Promise<void> {
    pickComingDays(env, ctx);
    ctx.waitUntil(deleteExpiredSessions(env));
    ctx.waitUntil(clearStalePlaying(env));
  },

  async fetch(request: Request, env: Bindings, ctx?: ExecutionContext): Promise<Response> {
    // Reads can come from a database copy near the player, never older than what this browser has seen (db.ts).
    const session = openSession(env.DB, request);
    const response = await route(request, { ...env, DB: session, later: ctx && ((work) => ctx.waitUntil(work)) });
    return localCookies(withBookmark(response, session, request), env);
  },
};

/**
 * Locally (`.dev.vars` sets SITE_ORIGIN to a plain http address), cookies go without Secure: Safari, unlike Chrome,
 * drops a Secure cookie on http://localhost, so in the iPhone simulator nobody could sign in. The live site is https.
 */
function localCookies(response: Response, env: Bindings): Response {
  const cookies = response.headers.getSetCookie();
  if (!env.SITE_ORIGIN?.startsWith("http:") || !cookies.length || response.status === 101) return response;
  const copy = new Response(response.body, response);
  copy.headers.delete("set-cookie");
  for (const cookie of cookies) copy.headers.append("set-cookie", cookie.replace(/;\s*Secure/i, ""));
  return copy;
}

async function route(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const { pathname } = url;

  // One address per page: www.yakpack.fun → yakpack.fun.
  if (url.hostname.startsWith("www.")) {
    url.hostname = url.hostname.slice(4);
    return Response.redirect(url.toString(), 301);
  }

  if (pathname.startsWith("/api/her-name/")) {
    try {
      const response = await herNameRoutes(request, env, pathname);
      if (response) return response;
    } catch (err) {
      // Most likely the her_name_named table is missing: run npm run db:migrate:remote.
      console.error("Her name error", err);
      return json({ error: "server_error" }, 500);
    }
  }

  if (pathname.startsWith("/api/dibs/daily/") || pathname === "/api/dibs/stats") {
    try {
      const response = await dibsRoutes(request, env, pathname);
      if (response) return response;
    } catch (err) {
      console.error("Dibs error", err);
      return json({ error: "server_error" }, 500);
    }
  }

  if (pathname.startsWith("/api/wildcard/daily/")) {
    try {
      const response = await wildcardRoutes(request, env, pathname);
      if (response) return response;
    } catch (err) {
      console.error("Wildcard error", err);
      return json({ error: "server_error" }, 500);
    }
  }

  if (pathname.startsWith("/api/offside/daily/")) {
    try {
      const response = await offsideRoutes(request, env, pathname);
      if (response) return response;
    } catch (err) {
      console.error("Offside error", err);
      return json({ error: "server_error" }, 500);
    }
  }

  if (pathname === "/api/daily" || DAILY_PATH.test(pathname)) {
    try {
      const response = await dailyRoutes(request, env, pathname);
      if (response) return response;
    } catch (err) {
      // Most likely the daily tables are missing: run npm run db:migrate:remote.
      console.error("Daily error", err);
      return json({ error: "server_error" }, 500);
    }
  }

  if (pathname === "/api/friends" || pathname.startsWith("/api/friends/")) {
    try {
      const response = await friendsRoutes(request, env, pathname);
      if (response) return response;
    } catch (err) {
      // Most likely the friendships table is missing: run npm run db:migrate:remote.
      console.error("Friends error", err);
      return json({ error: "server_error" }, 500);
    }
  }

  const room = await roomRoutes(request, env, pathname);
  if (room) return room;

  if (pathname === "/api/errors") return reportError(request, env);
  if (pathname === "/api/upcoming") return upcoming(request, env);

  if (pathname === "/api/me") return me(request, env);

  if (pathname === "/api/auth/google") return startGoogle(request, env);
  if (pathname === "/api/auth/google/callback") return finishGoogle(request, env);
  if (pathname === "/api/auth/delete") return deleteAccount(request, env);
  if (pathname === "/api/auth/signout") {
    if (request.method !== "POST") return json({ error: "method_not_allowed" }, 405);
    return json({ ok: true }, 200, { "set-cookie": await endSession(request, env) });
  }

  if (pathname === "/api/me/games") {
    const user = await currentUser(request, env);
    const type = new URL(request.url).searchParams.get("type") ?? "ballpark";
    return json(user ? await myGames(env, user, type) : []);
  }

  if (pathname === "/api/me/votes") {
    const user = await currentUser(request, env);
    const type = new URL(request.url).searchParams.get("type") ?? "slice";
    try {
      return json(user ? await myVotes(env, user, type) : {});
    } catch (err) {
      // Most likely the category_votes table is missing: run npm run db:migrate:remote.
      console.error("Couldn't read votes", err);
      return json({ error: "server_error" }, 500);
    }
  }

  if (pathname === "/api/votes") {
    if (request.method !== "POST") return json({ error: "method_not_allowed" }, 405);
    const user = await currentUser(request, env);
    if (!user) return json({ error: "no_session" }, 401);
    if (await overLimit(env.VOTE_LIMITER, request)) return json({ error: "rate_limited" }, 429);
    try {
      const vote = await castVote(env, user, await request.json().catch(() => null));
      return vote ? json({ vote }) : json({ error: "bad_request" }, 400);
    } catch (err) {
      console.error("Couldn't save a vote", err);
      return json({ error: "server_error" }, 500);
    }
  }

  const game = pathname.match(/^\/api\/games\/([A-Za-z0-9_-]+)$/);
  if (game) {
    const result = await gameResult(env, game[1], await currentUser(request, env));
    return result ? json(result) : json({ error: "not_found" }, 404);
  }

  if (pathname === "/api/grade") {
    try {
      return await grade(request, env);
    } catch (err) {
      console.error(err);
      return json({ error: "upstream_error" }, 502);
    }
  }
  if (pathname.startsWith("/api/")) return new Response("Not found", { status: 404 });
  // A page of the app (see run_worker_first in wrangler.toml): its HTML, with its link preview. The home page also gets
  // today's dailies, so they show with the page instead of after another trip to the server.
  return servePage(request, env, pathname === "/" && request.method === "GET" ? homeDailies(request, env) : undefined);
}
