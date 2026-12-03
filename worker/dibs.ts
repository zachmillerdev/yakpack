// Dibs' Daily routes (see the list at the top of index.ts). The browser plays the grid; the server hands it out and,
// when the play is saved, checks every word is really in the grid and works out the points itself.
//   POST /api/dibs/daily/:day/start    Start a day's Daily: its grid and every word in it (counts toward your streak)
//   POST /api/dibs/daily/:day/finish   The words you found: { words: ["pear", …] }
//   GET  /api/dibs/stats               Your games with friends: how many, and how often you came 1st, 2nd and 3rd
import type { Env } from "./env";
import { currentUser, later } from "./session";
import { finishPlayStatements, getDay, hasFinished, startPlay, startPlayStatement } from "./daily";
import { saveGameSummary } from "./history";
import { DIBS_DAILY } from "./dibs-daily";
import { gridById, publicGrid, wordPoints } from "./dibs-data";
import { GAME } from "../src/games/dibs/settings";
import { DAY_PATTERN } from "../src/lib/daily/daily";
import type { DibsStats } from "../src/lib/apiTypes";

const json = (body: unknown, status = 200) => Response.json(body, { status });

/** A Dibs address, or null if it isn't one. */
export async function dibsRoutes(request: Request, env: Env, pathname: string): Promise<Response | null> {
  if (pathname === "/api/dibs/stats") {
    if (request.method !== "GET") return json({ error: "method_not_allowed" }, 405);
    const user = await currentUser(request, env);
    // Kept by the browser for a few minutes, so going back and forth to the Dibs page doesn't count up all your games
    // every time. They only change when you finish a game with friends, and then the page asks afresh (fetchStats).
    return Response.json(user ? await dibsStats(env, user.id) : NO_STATS, {
      headers: { "Cache-Control": `private, max-age=${STATS_CACHE_SECONDS}`, Vary: "Cookie" },
    });
  }
  const m = pathname.match(/^\/api\/dibs\/daily\/([0-9-]+)\/(start|finish)$/);
  if (!m || !DAY_PATTERN.test(m[1])) return null;
  if (request.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  const user = await currentUser(request, env);
  if (!user) return json({ error: "no_session" }, 401);
  const day = m[1];
  const [row, finished] = await Promise.all([getDay(env, DIBS_DAILY, day), hasFinished(env, GAME, day, user)]);
  const record = row ? gridById(row.itemIds[0]) : null;
  if (!row || !record) return json({ error: "not_found" }, 404);
  if (finished) return json({ error: "finished" }, 409);
  const grid = publicGrid(record);
  if (m[2] === "start") {
    // Saved after the response: the main database may be far away, and finishing records the start too.
    await later(env, startPlay(env, GAME, day, user.id));
    return json({ grid, number: row.number });
  }

  const body = (await request.json().catch(() => null)) as { words?: unknown } | null;
  if (!Array.isArray(body?.words) || body.words.length > 2000 || !body.words.every((w) => typeof w === "string"))
    return json({ error: "bad_request" }, 400);
  // Only words really in the grid count, once each; anything else is dropped.
  const inGrid = new Set(grid.words);
  const found = [...new Set((body.words as string[]).map((w) => w.toLowerCase()))].filter((w) => inGrid.has(w));
  const total = found.reduce((sum, w) => sum + wordPoints(grid, w), 0);
  const finishedAt = Date.now();
  const gameId = await saveGameSummary(
    env,
    {
      gameType: GAME,
      settings: { mode: "daily", day, number: row.number, grid: record.id, found },
      startedAt: finishedAt,
      finishedAt,
      players: [{ userId: user.id, name: user.displayName || "You", score: total }],
      keepDisplayNames: true,
    },
    // Finishing without starting (a lost request) starts it too, so the play exists to finish.
    (id) => [
      startPlayStatement(env, GAME, day, user.id),
      ...finishPlayStatements(env, { game: GAME, day, userId: user.id, total, scores: [total], gameId: id, finishedAt }),
    ],
  );
  return json({ gameId, total });
}

const NO_STATS: DibsStats = { played: 0, first: 0, second: 0, third: 0 };
/** How long a browser keeps your stats before asking again (see dibsRoutes). */
const STATS_CACHE_SECONDS = 300;

/**
 * Your games with friends (not Dailies): how many you've played, and how often you finished 1st, 2nd and 3rd (a tie
 * counts as the shared place). Games where you were the only player are left out, so practice doesn't count as a win.
 * CROSS JOIN starts from your own games (by the game_players_by_user index), not every Dibs game.
 */
export async function dibsStats(env: Env, userId: string): Promise<DibsStats> {
  const row = await env.DB.prepare(
    `SELECT COUNT(*) AS played,
            COALESCE(SUM(p.place = 1), 0) AS first,
            COALESCE(SUM(p.place = 2), 0) AS second,
            COALESCE(SUM(p.place = 3), 0) AS third
       FROM game_players p
      CROSS JOIN games g ON g.id = p.game_id
      WHERE p.user_id = ? AND g.game_type = ? AND json_extract(g.settings, '$.mode') = 'friends'
        AND (SELECT COUNT(*) FROM game_players o WHERE o.game_id = g.id) > 1`,
  )
    .bind(userId, GAME)
    .first<DibsStats>();
  return row ?? NO_STATS;
}
