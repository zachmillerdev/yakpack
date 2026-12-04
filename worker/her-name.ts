// Her name's routes (see the list at the top of index.ts). The game runs in the browser, which holds the women list
// and scores names; these save what it reports. Nothing here can check a name is real (the list isn't on the server),
// only that the request has the right shape, which is all the trust the game needs.
//   POST /api/her-name/daily/:day/start    Starting a day's roll call (counts toward your streak; once only)
//   POST /api/her-name/daily/:day/finish   Your points and the women you named, per round
//   GET  /api/her-name/daily/:day/woman    The day's Woman of the day, once you've finished it, and how many named her
//   GET  /api/her-name/list                Every woman you've named in "Name them all"
//   POST /api/her-name/list                Add women to it: { ids: [36153, …] }
import type { Env } from "./env";
import { currentUser, later, type User } from "./session";
import { COUNTS_TTL_MS, dayCounts, finishPlayStatements, getDay, hasFinished, myPlay, startPlay, startPlayStatement } from "./daily";
import { NAMED_HER_SLOT, featuredOn } from "./her-name-featured";
import { saveGameSummary } from "./history";
import { HER_NAME_DAILY } from "./her-name-daily";
import { GAME, MAX_ROUND_POINTS } from "../src/games/her-name/settings";
import { DAY_PATTERN, playerCount } from "../src/lib/daily/daily";

const json = (body: unknown, status = 200) => Response.json(body, { status });

/** The most women one request can add, and the most one round can name. */
export const MAX_IDS = 200;
export const MAX_NAMED_PER_ROUND = 500;

const isWomanId = (v: unknown): v is number => Number.isInteger(v) && (v as number) > 0 && (v as number) < 1e10;

async function limited(env: Env, user: User): Promise<boolean> {
  if (!env.HER_NAME_LIMITER) return false;
  return !(await env.HER_NAME_LIMITER.limit({ key: user.id })).success;
}

/** A Her name address, or null if it isn't one. */
export async function herNameRoutes(request: Request, env: Env, pathname: string): Promise<Response | null> {
  if (pathname === "/api/her-name/list") return list(request, env);
  const m = pathname.match(/^\/api\/her-name\/daily\/([0-9-]+)\/(start|finish|woman)$/);
  if (!m || !DAY_PATTERN.test(m[1])) return null;
  if (m[2] === "woman") return woman(request, env, m[1]);
  if (request.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  const user = await currentUser(request, env);
  if (!user) return json({ error: "no_session" }, 401);
  const day = m[1];
  const finishing = m[2] !== "start";
  const [row, finished, featured] = await Promise.all([
    getDay(env, HER_NAME_DAILY, day),
    hasFinished(env, GAME, day, user),
    // For finishing: the day's Woman of the day, to count her if you named her.
    finishing ? featuredOn(env, day) : null,
  ]);
  if (!row) return json({ error: "not_found" }, 404);
  if (finished) return json({ error: "finished" }, 409);
  if (!finishing) {
    // Saved after the response: the main database may be far away, and finishing records the start too.
    await later(env, startPlay(env, GAME, day, user.id));
    return json({ categories: row.itemIds });
  }
  if (await limited(env, user)) return json({ error: "rate_limited" }, 429);
  const rounds = parseRounds(await request.json().catch(() => null), row.itemIds);
  if (!rounds) return json({ error: "bad_request" }, 400);
  const total = rounds.reduce((sum, r) => sum + r.points, 0);
  // Named the day's Woman of the day (in any round): one more in her count.
  const namedHer = featured != null && rounds.some((r) => r.named.includes(featured.id));
  const finishedAt = Date.now();
  const gameId = await saveGameSummary(
    env,
    {
      gameType: GAME,
      settings: { mode: "daily", day, number: row.number, rounds: rounds.map((r, i) => ({ category: row.itemIds[i], ...r })) },
      startedAt: finishedAt,
      finishedAt,
      players: [{ userId: user.id, name: user.displayName || "You", score: total }],
      keepDisplayNames: true,
    },
    // Finishing without starting (a lost request) starts it too, so the play exists to finish.
    (id) => [
      startPlayStatement(env, GAME, day, user.id),
      ...finishPlayStatements(
        env,
        { game: GAME, day, userId: user.id, total, scores: rounds.map((r) => r.points), gameId: id, finishedAt },
        namedHer ? [[NAMED_HER_SLOT, 1]] : [],
      ),
    ],
  );
  return json({ gameId, total });
}

/**
 * GET /api/her-name/daily/:day/woman: `{ woman, named, players }`, the day's Woman of the day (null if the day has none)
 * and how many of its players named her, once you've finished the day (before that she'd be a hint).
 */
async function woman(request: Request, env: Env, day: string): Promise<Response> {
  if (request.method !== "GET") return json({ error: "method_not_allowed" }, 405);
  const [play, featured] = await Promise.all([myPlay(env, GAME, day, await currentUser(request, env)), featuredOn(env, day)]);
  if (play?.finished_at == null) return json({ error: "not_finished" }, 403);
  if (!featured) return json({ woman: null, named: 0, players: 0 });
  // Just finished: read the counts fresh, so your own play is in them.
  const slots = await dayCounts(env, GAME, day, Date.now() - play.finished_at < COUNTS_TTL_MS);
  const named = slots.get(NAMED_HER_SLOT)?.find(([score]) => score === 1)?.[1] ?? 0;
  return json({ woman: featured, named, players: playerCount(slots.get(-1) ?? []) });
}

/**
 * `{ rounds: [{ category, points, named: [ids] }, …] }`, in the day's order (`categories`, DAILY_ROUNDS of them for days
 * picked since it last changed), or null if it isn't that. A day's category missing from the rounds counts as 0 points
 * and no names: a page older than the category leaves it out, and its player's roll call still saves. Rounds without
 * their category (from a page before they were sent) must be exactly the day's.
 */
function parseRounds(body: unknown, categories: string[]): { points: number; named: number[] }[] | null {
  const rounds = (body as { rounds?: unknown } | null)?.rounds;
  if (!Array.isArray(rounds) || !rounds.length || rounds.length > categories.length) return null;
  const byCategory = new Map<string, { points: number; named: number[] }>();
  const inOrder = [];
  for (const r of rounds as { category?: unknown; points?: unknown; named?: unknown }[]) {
    const { category, points, named } = r ?? {};
    if (!Number.isInteger(points) || (points as number) < 0 || (points as number) > MAX_ROUND_POINTS) return null;
    if (!Array.isArray(named) || named.length > MAX_NAMED_PER_ROUND || !named.every(isWomanId)) return null;
    const round = { points: points as number, named: [...new Set(named as number[])] };
    if (category === undefined) inOrder.push(round);
    else if (typeof category !== "string" || !categories.includes(category) || byCategory.has(category)) return null;
    else byCategory.set(category, round);
  }
  if (inOrder.length) return inOrder.length === categories.length && !byCategory.size ? inOrder : null;
  return categories.map((c) => byCategory.get(c) ?? { points: 0, named: [] });
}

async function list(request: Request, env: Env): Promise<Response> {
  const user = await currentUser(request, env);
  if (request.method === "GET") {
    if (!user) return json({ named: [] });
    const { results } = await env.DB.prepare("SELECT woman_id, named_at FROM her_name_named WHERE user_id = ? ORDER BY named_at, woman_id")
      .bind(user.id)
      .all<{ woman_id: number; named_at: number }>();
    return json({ named: results.map((r) => [r.woman_id, r.named_at]) });
  }
  if (request.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  if (!user) return json({ error: "no_session" }, 401);
  if (await limited(env, user)) return json({ error: "rate_limited" }, 429);
  const ids = ((await request.json().catch(() => null)) as { ids?: unknown } | null)?.ids;
  if (!Array.isArray(ids) || !ids.length || ids.length > MAX_IDS || !ids.every(isWomanId)) return json({ error: "bad_request" }, 400);
  const now = Date.now();
  // Already named: OR IGNORE keeps the first time.
  await env.DB.batch(
    [...new Set(ids as number[])].map((id) =>
      env.DB.prepare("INSERT OR IGNORE INTO her_name_named (user_id, woman_id, named_at) VALUES (?, ?, ?)").bind(user.id, id, now),
    ),
  );
  return json({ ok: true });
}
