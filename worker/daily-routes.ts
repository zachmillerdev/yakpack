// The addresses of every game's dailies (docs/dailies.md): today's, past ones, results, and playing the ones that are
// played in a room; and the nightly run that picks them. What a daily does is in daily.ts and each game's <game>-daily.ts.
import { DAILY_GAMES, slugPattern, type DailyGameSlug, type RoomGameSlug } from "../src/games/list";
import type { DailyOverview } from "../src/lib/apiTypes";
import { DAY_PATTERN, addDays, dailyDay } from "../src/lib/daily/daily";
import {
  DAYS_AHEAD,
  ensureDays,
  type DailyGame,
  getDay,
  hasFinished,
  leftovers,
  overview as dailyOverview,
  results as dailyResults,
  today as dailyToday,
} from "./daily";
import { SLICE_DAILY } from "./slice-daily";
import { BALLPARK_DAILY } from "./ballpark-daily";
import { HER_NAME_DAILY } from "./her-name-daily";
import { WILDCARD_DAILY } from "./wildcard-daily";
import { ensureFeatured } from "./her-name-featured";
import { DIBS_DAILY } from "./dibs-daily";
import { OFFSIDE_DAILY } from "./offside-daily";
import { addBots } from "./bots";
import type { Env } from "./env";
import { json } from "./http";
import { GAME_HEADER } from "./room-codes";
import { USER_HEADER, currentUser } from "./session";

/** Today's daily in every game, in Yak Pack's order, for its home page (GET /api/daily, and in the page itself). */
export async function homeDailies(request: Request, env: Env): Promise<DailyOverview> {
  const games = DAILY_GAMES.map(({ slug }) => [slug, DAILIES[slug].daily] as [string, DailyGame]);
  return dailyOverview(env, games, await currentUser(request, env));
}

/**
 * Each game's daily, and `inRoom` if it's played in one of the game's rooms (Slice, Ballpark). The others' run in the
 * browser and are saved through her-name.ts, dibs.ts, offside.ts and wildcard.ts.
 */
const DAILIES: Record<DailyGameSlug, { daily: DailyGame; inRoom?: RoomGameSlug }> = {
  slice: { daily: SLICE_DAILY, inRoom: "slice" },
  ballpark: { daily: BALLPARK_DAILY, inRoom: "ballpark" },
  dibs: { daily: DIBS_DAILY },
  wildcard: { daily: WILDCARD_DAILY },
  "her-name": { daily: HER_NAME_DAILY },
  offside: { daily: OFFSIDE_DAILY },
};

/** A game's dailies, at the same addresses for every game. */
export const DAILY_PATH = new RegExp(`^/api/${slugPattern(DAILY_GAMES)}/daily(/.*)?$`);

/** Answer a WebSocket request with an error the browser can read (it can't read a refused handshake), then close. */
function refuseSocket(error: "no_room" | "finished"): Response {
  const pair = new WebSocketPair();
  const [client, server] = [pair[0], pair[1]];
  server.accept();
  server.send(JSON.stringify({ type: "error", error }));
  server.close(4000, error);
  return new Response(null, { status: 101, webSocket: client });
}

/** The answer for a daily's address (see the list in index.ts), or null if it isn't one. */
export async function dailyRoutes(request: Request, env: Env, pathname: string): Promise<Response | null> {
  if (pathname === "/api/daily") return json(await homeDailies(request, env));
  const address = pathname.match(DAILY_PATH);
  if (!address) return null;
  const game = address[1] as DailyGameSlug;
  const rest = address[2] ?? "";
  const { daily, inRoom } = DAILIES[game];
  if (rest === "") {
    const body = await dailyToday(env, daily, await currentUser(request, env));
    return body ? json(body) : json({ error: "not_found" }, 404);
  }
  if (rest === "/leftovers") return json(await leftovers(env, daily, await currentUser(request, env)));

  const match = rest.match(/^\/([0-9-]+)\/(results|ws)$/);
  if (!match || !DAY_PATTERN.test(match[1])) return null;
  const day = match[1];
  const user = await currentUser(request, env);
  if (match[2] === "results") return json(await dailyResults(env, daily, day, user));

  // Playing: your own room for this day, set up on the first visit with the day's items.
  if (!inRoom) return null;
  if (request.headers.get("Upgrade")?.toLowerCase() !== "websocket") return json({ error: "expected_websocket" }, 426);
  if (!user) return refuseSocket("no_room");
  const [row, finished] = await Promise.all([getDay(env, daily, day), hasFinished(env, daily.game, day, user)]);
  if (!row) return refuseSocket("no_room");
  if (finished) return refuseSocket("finished");
  const url = new URL("https://room/daily");
  url.searchParams.set("day", day);
  url.searchParams.set("number", String(row.number));
  url.searchParams.set("ids", JSON.stringify(row.itemIds));
  url.searchParams.set("name", user.displayName || "You");
  const headers = new Headers(request.headers);
  headers.set(USER_HEADER, user.id);
  headers.set(GAME_HEADER, inRoom);
  const room = env.ROOMS.get(env.ROOMS.idFromName(`daily:${inRoom}:${day}:${user.id}`));
  return room.fetch(new Request(url, { method: "GET", headers }));
}

/** The nightly run: picks each game's daily for today and the next week, Her name's Woman of the
 * day for each, and the bots everyone's compared with (bots.ts). */
export function pickComingDays(env: Env, ctx: ExecutionContext): void {
  const all = Object.values(DAILIES).map(({ daily }) => {
    const picked = ensureDays(env, daily, dailyDay(), DAYS_AHEAD + 1);
    // Her name: then each of those days' Woman of the day (her-name-featured.ts).
    ctx.waitUntil(daily === HER_NAME_DAILY ? picked.then(() => ensureFeatured(env, addDays(dailyDay(), DAYS_AHEAD))) : picked);
    return picked;
  });
  // Even if one game couldn't be picked.
  ctx.waitUntil(Promise.allSettled(all).then(() => addBots(env)));
}
