// Daily modes on the server, for any game (Slice's Daily pie and Ballpark's Daily): picking each day's items, and reading
// plays back for the home card, the Leftovers list and the results page. Each game describes itself with a
// DailyGame (Slice's is in slice-daily.ts). The game itself runs in that game's own room (for Slice, a one-player
// SliceRoom), which records the start (startPlay) and the finished play (finishPlayStatements).
//
// Each day's items are picked ahead of time by a nightly scheduled run (see `pickComingDays` in daily-routes.ts and
// [triggers] in wrangler.toml), which keeps the next week filled in. If a day is somehow still missing when someone
// opens it, it's picked on the spot.
import {
  REPEAT_WINDOW_DAYS,
  addDays,
  dailyDay,
  daysBetween,
  nextDailyAt,
  pickDailyItems,
  pickDailySlots,
  playerCount,
  topPercent,
  type ScoreCounts,
} from "../src/lib/daily/daily";
import type { DailyLeftover, DailyOverview, DailyPlay, DailyResults, DailyToday } from "../src/lib/apiTypes";
import type { DailyGame } from "../src/lib/daily/daily";
import { memo } from "./memo";

export type { DailyGame };
import type { Env } from "./env";
import type { User } from "./session";

/** How many days ahead the nightly run keeps picked (today plus this many). */
export const DAYS_AHEAD = 7;

export interface DailyRow {
  day: string;
  number: number;
  itemIds: string[];
}

interface DailyDbRow {
  day: string;
  number: number;
  item_ids: string;
}

const toRow = (r: DailyDbRow): DailyRow => ({ day: r.day, number: r.number, itemIds: JSON.parse(r.item_ids) as string[] });

/** How many days either side of a day to look at when picking it: the repeat window, or longer for concrete items. */
const lookBack = (g: DailyGame) => Math.max(REPEAT_WINDOW_DAYS, g.concreteRepeatWindow ?? 0);

/**
 * Make sure `from` and the `count - 1` days after it have their items picked, in date order, so each day can steer
 * clear of the days before it. An item used within REPEAT_WINDOW_DAYS of a day (before or after it) isn't picked for
 * it. Days already picked are never changed.
 */
export async function ensureDays(env: Env, g: DailyGame, from: string, count: number): Promise<void> {
  const last = addDays(from, count - 1);
  const { results } = await env.DB.prepare("SELECT day, number, item_ids FROM daily WHERE game = ? AND day BETWEEN ? AND ? ORDER BY day")
    .bind(g.game, addDays(from, -lookBack(g)), addDays(last, lookBack(g)))
    .all<DailyDbRow>();
  const known = new Map(results.map((r) => [r.day, toRow(r)]));
  const missing = Array.from({ length: count }, (_, i) => addDays(from, i)).filter((d) => !known.has(d));
  if (!missing.length) return;

  // Numbering: #1 is the first day ever picked, and each day after it is one more.
  const first = await env.DB.prepare("SELECT day, number FROM daily WHERE game = ? ORDER BY day LIMIT 1")
    .bind(g.game)
    .first<{ day: string; number: number }>();
  const ids = g.itemIds();
  const statements: D1PreparedStatement[] = [];
  for (const day of missing) {
    const recent = new Map<string, number>(); // item (its pool, for concrete ones) → days to its nearest use
    const recentItems = new Map<string, number>();
    const window = Math.min(g.repeatWindow ?? REPEAT_WINDOW_DAYS, REPEAT_WINDOW_DAYS);
    const itemWindow = g.concreteRepeatWindow ?? REPEAT_WINDOW_DAYS;
    for (const [d, row] of known) {
      if (d === day) continue;
      const apart = Math.abs(daysBetween(day, d));
      if (apart <= window)
        row.itemIds.forEach((id) => {
          const pool = g.poolId?.(id) ?? id;
          recent.set(pool, Math.min(apart, recent.get(pool) ?? apart));
        });
      if (apart <= itemWindow) row.itemIds.forEach((id) => recentItems.set(id, Math.min(apart, recentItems.get(id) ?? apart)));
    }
    const fitting = g.fits ? ids.filter((id) => g.fits!(id, recentItems)) : ids;
    let pool = fitting.length ? fitting : ids;
    if (g.family) {
      // Leave out families used within familyWindow days, if what's left can still fill the day.
      const usedFamilies = new Set(
        [...known]
          .filter(([d]) => d !== day && Math.abs(daysBetween(day, d)) <= (g.familyWindow ?? 0))
          .flatMap(([, row]) => row.itemIds.flatMap((id) => g.family!(g.poolId?.(id) ?? id) ?? [])),
      );
      const open = pool.filter((id) => {
        const f = g.family!(id);
        return f == null || !usedFamilies.has(f);
      });
      if (open.length >= g.perDay) pool = open;
    }
    // A day gets at most one of a family, as for a group.
    const family = g.family;
    const group = family
      ? (id: string) => {
          const f = family(id);
          return [g.group?.(id) ?? [], f == null ? [] : [`family:${f}`]].flat();
        }
      : g.group;
    const itemIds = (
      g.slot
        ? pickDailySlots(pool, recent, g.perDay, g.slot, Math.random, group)
        : pickDailyItems(pool, recent, g.perDay, Math.random, group, g.weight)
    ).map((id) => g.concrete?.(id, recentItems) ?? id);
    const number = first ? first.number + daysBetween(first.day, day) : 1 + daysBetween(missing[0], day);
    known.set(day, { day, number, itemIds });
    // OR IGNORE: if another request picked this day a moment ago, theirs stands (both get the same pie).
    statements.push(
      env.DB.prepare("INSERT OR IGNORE INTO daily (game, day, number, item_ids, created_at) VALUES (?, ?, ?, ?, ?)").bind(
        g.game,
        day,
        number,
        JSON.stringify(itemIds),
        Date.now(),
      ),
    );
  }
  await env.DB.batch(statements);
}

/** Each day's pie, kept an hour per Worker instance: the most read row of all, and picked once, never changed. */
const days = memo<DailyRow>(60 * 60 * 1000);

/** One day's pie, or null if there's none (a future day, or before the first one). Picks today's if it's missing. */
export async function getDay(env: Env, g: DailyGame, day: string): Promise<DailyRow | null> {
  const today = dailyDay();
  if (day > today) return null;
  const key = `${g.game}:${day}`;
  const hit = days.get(key);
  if (hit) return hit;
  const read = () =>
    env.DB.prepare("SELECT day, number, item_ids FROM daily WHERE game = ? AND day = ?").bind(g.game, day).first<DailyDbRow>();
  let row = await read();
  if (!row && day === today) {
    await ensureDays(env, g, today, 1);
    row = await read();
  }
  if (!row) return null;
  const found = toRow(row);
  days.set(key, found);
  return found;
}

// ── Counts (for percentiles) ─────────────────────────────────────────────

/** A day's score counts, bots' too (bots.ts), kept for a minute per Worker instance so busy results pages don't re-read them every time. */
const countsCache = new Map<string, { at: number; slots: Map<number, ScoreCounts> }>();
export const COUNTS_TTL_MS = 60_000;

export async function dayCounts(env: Env, game: string, day: string, fresh = false): Promise<Map<number, ScoreCounts>> {
  const key = `${game}:${day}`;
  const hit = countsCache.get(key);
  if (hit && !fresh && Date.now() - hit.at < COUNTS_TTL_MS) return hit.slots;
  const { results } = await env.DB.prepare(
    `SELECT slot, score, SUM(n) AS n FROM (
       SELECT slot, score, n FROM daily_counts WHERE game = ?1 AND day = ?2
       UNION ALL SELECT slot, score, n FROM daily_bot_counts WHERE game = ?1 AND day = ?2
     ) GROUP BY slot, score`,
  )
    .bind(game, day)
    .all<{ slot: number; score: number; n: number }>();
  const slots = new Map<number, ScoreCounts>();
  for (const r of results) {
    if (!slots.has(r.slot)) slots.set(r.slot, []);
    slots.get(r.slot)!.push([r.score, r.n]);
  }
  countsCache.set(key, { at: Date.now(), slots });
  return slots;
}

/**
 * The statements that record a finished play: your scores, and one more player at each of your scores in the counts.
 * The counts only go up if the play wasn't already finished, so saving twice can't count you twice. Run them in
 * one batch (a transaction), counts first.
 */
export function finishPlayStatements(
  env: Env,
  play: { game: string; day: string; userId: string; total: number; scores: number[]; gameId: string | null; finishedAt: number },
  /** More counts to add one to, as [slot, score], in slots of the game's own below -1 (Her name: -2 for naming the Woman of the day). */
  extra: [number, number][] = [],
): D1PreparedStatement[] {
  const db = env.DB;
  const count = (slot: number, score: number) =>
    db
      .prepare(
        `INSERT INTO daily_counts (game, day, slot, score, n)
         SELECT ?, ?, ?, ?, 1 WHERE EXISTS (SELECT 1 FROM daily_plays WHERE game = ? AND day = ? AND user_id = ? AND finished_at IS NULL)
         ON CONFLICT (game, day, slot, score) DO UPDATE SET n = n + 1`,
      )
      .bind(play.game, play.day, slot, score, play.game, play.day, play.userId);
  return [
    count(-1, play.total),
    ...play.scores.map((s, i) => count(i, s)),
    ...extra.map(([slot, score]) => count(slot, score)),
    db
      .prepare(
        "UPDATE daily_plays SET finished_at = ?, total = ?, scores = ?, game_id = ? WHERE game = ? AND day = ? AND user_id = ? AND finished_at IS NULL",
      )
      .bind(play.finishedAt, play.total, JSON.stringify(play.scores), play.gameId, play.game, play.day, play.userId),
  ];
}

/** Record that someone started a day's daily (once; starting again changes nothing). */
export async function startPlay(env: Env, game: string, day: string, userId: string): Promise<void> {
  await startPlayStatement(env, game, day, userId).run();
}

/** startPlay's statement, to run in the same batch as finishPlayStatements (before them) when finishing. */
export function startPlayStatement(env: Env, game: string, day: string, userId: string): D1PreparedStatement {
  return env.DB.prepare("INSERT OR IGNORE INTO daily_plays (game, day, user_id, started_at, on_time) VALUES (?, ?, ?, ?, ?)").bind(
    game,
    day,
    userId,
    Date.now(),
    day === dailyDay() ? 1 : 0,
  );
}

interface PlayRow {
  day: string;
  started_at: number;
  finished_at: number | null;
  total: number | null;
  scores: string | null;
  game_id: string | null;
}

export async function myPlay(env: Env, game: string, day: string, user: User | null): Promise<PlayRow | null> {
  if (!user) return null;
  return env.DB.prepare(
    "SELECT day, started_at, finished_at, total, scores, game_id FROM daily_plays WHERE game = ? AND day = ? AND user_id = ?",
  )
    .bind(game, day, user.id)
    .first<PlayRow>();
}

/** Whether you've played any of a game's dailies, any day (for the daily page: then it skips How it works). */
async function playedBefore(env: Env, game: string, user: User | null): Promise<boolean> {
  if (!user) return false;
  return !!(await env.DB.prepare("SELECT 1 FROM daily_plays WHERE user_id = ? AND game = ? LIMIT 1").bind(user.id, game).first());
}

/** Whether you've finished a day's daily (then it can't be played again). */
export async function hasFinished(env: Env, game: string, day: string, user: User): Promise<boolean> {
  return !!(await myPlay(env, game, day, user))?.finished_at;
}

// ── What the pages read ──────────────────────────────────────────────────

/** GET /api/<game>/daily */
export async function today(env: Env, g: DailyGame, user: User | null): Promise<DailyToday | null> {
  const day = dailyDay();
  const [row, play, streak] = await Promise.all([
    getDay(env, g, day),
    myPlay(env, g.game, day, user),
    user ? streakOf(env, g.game, user, day) : 0,
  ]);
  if (!row) return null;
  const justFinished = play?.finished_at != null && Date.now() - play.finished_at < COUNTS_TTL_MS;
  const slots = await dayCounts(env, g.game, day, justFinished);
  const totals = slots.get(-1) ?? [];
  return {
    day,
    number: row.number,
    nextAt: nextDailyAt(),
    players: playerCount(totals),
    play: play ? toPlay(play, totals) : null,
    streak,
  };
}

/**
 * GET /api/daily: today's daily in each game (by its address, like "her-name"), whether you've played it, and your
 * Yak Pack streak. For the home page's Today's puzzles. A game whose daily can't be picked is left out.
 */
export async function overview(env: Env, games: [string, DailyGame][], user: User | null): Promise<DailyOverview> {
  const day = dailyDay();
  const [rows, streak] = await Promise.all([
    Promise.all(
      games.map(async ([slug, g]) => {
        const [row, play] = await Promise.all([getDay(env, g, day), myPlay(env, g.game, day, user)]);
        if (!row) return null;
        const status: DailyOverview["games"][number]["status"] = play?.finished_at != null ? "finished" : play ? "started" : "not_played";
        return { game: slug, number: row.number, status };
      }),
    ),
    user ? streakOf(env, null, user, day) : 0,
  ]);
  return { day, games: rows.filter((r) => r != null), streak };
}

function toPlay(row: PlayRow, totals: ScoreCounts | null): DailyPlay {
  const finished = row.finished_at != null && row.total != null;
  return {
    total: row.total,
    finished,
    top: finished && totals ? topPercent(totals, row.total!) : null,
    gameId: finished ? row.game_id : null,
  };
}

/**
 * Days in a row, up to today (or yesterday, if today's isn't done yet), that you finished the daily on its day. With
 * `game` null, any game's daily counts (Yak Pack's streak: at least one daily a day).
 */
async function streakOf(env: Env, game: string | null, user: User, today: string): Promise<number> {
  const { results } = await env.DB.prepare(
    `SELECT DISTINCT day FROM daily_plays WHERE ${game == null ? "" : "game = ? AND "}user_id = ? AND on_time = 1 AND finished_at IS NOT NULL AND day <= ? ORDER BY day DESC LIMIT 1000`,
  )
    .bind(...(game == null ? [] : [game]), user.id, today)
    .all<{ day: string }>();
  const days = new Set(results.map((r) => r.day));
  let day = days.has(today) ? today : addDays(today, -1);
  let streak = 0;
  while (days.has(day)) {
    streak += 1;
    day = addDays(day, -1);
  }
  return streak;
}

/** GET /api/<game>/daily/leftovers: every day so far (today's included), newest first, with your play and Top % where you've played. */
export async function leftovers(env: Env, g: DailyGame, user: User | null): Promise<DailyLeftover[]> {
  // Both at once: the days with your plays, and the total counts of the days you've finished (for their Top %).
  const [{ results }, counts] = await Promise.all([
    env.DB.prepare(
      `SELECT d.day, d.number, p.started_at, p.finished_at, p.total, p.scores, p.game_id
         FROM daily d LEFT JOIN daily_plays p ON p.game = d.game AND p.day = d.day AND p.user_id = ?
        WHERE d.game = ? AND d.day <= ? ORDER BY d.day DESC LIMIT 400`,
    )
      .bind(user?.id ?? "", g.game, dailyDay())
      .all<PlayRow & { number: number }>(),
    user
      ? env.DB.prepare(
          // Real players' and the bots'. CROSS JOIN starts from your own days, not every day of the game.
          ["daily_counts", "daily_bot_counts"]
            .map(
              (table) =>
                `SELECT c.day, c.score, c.n FROM daily_plays p CROSS JOIN ${table} c ON c.game = p.game AND c.day = p.day AND c.slot = -1
                  WHERE p.user_id = ?1 AND p.game = ?2 AND p.finished_at IS NOT NULL`,
            )
            .join(" UNION ALL "),
        )
          .bind(user.id, g.game)
          .all<{ day: string; score: number; n: number }>()
          .then((r) => r.results)
      : [],
  ]);
  const totalsByDay = new Map<string, ScoreCounts>();
  for (const c of counts) {
    if (!totalsByDay.has(c.day)) totalsByDay.set(c.day, []);
    totalsByDay.get(c.day)!.push([c.score, c.n]);
  }
  return results.map((r) => ({
    day: r.day,
    number: r.number,
    play: r.started_at != null ? toPlay(r, totalsByDay.get(r.day) ?? null) : null,
  }));
}

/** GET /api/<game>/daily/:day/results */
export async function results(env: Env, g: DailyGame, day: string, user: User | null): Promise<DailyResults> {
  const [row, play, before] = await Promise.all([getDay(env, g, day), myPlay(env, g.game, day, user), playedBefore(env, g.game, user)]);
  if (!row) return { status: "not_found" };
  if (!play) return { status: "not_played", day, number: row.number, playedBefore: before };
  if (play.finished_at == null || play.total == null) return { status: "in_progress", day, number: row.number };
  // Just finished: read the counts fresh, so your own play is in them.
  const slots = await dayCounts(env, g.game, day, Date.now() - play.finished_at < COUNTS_TTL_MS);
  const scores = JSON.parse(play.scores ?? "[]") as number[];
  return {
    status: "finished",
    day,
    number: row.number,
    total: play.total,
    counts: slots.get(-1) ?? [[play.total, 1]],
    items: row.itemIds.map((id, i) => ({
      id,
      title: g.title(id),
      score: scores[i] ?? 0,
      counts: slots.get(i) ?? [[scores[i] ?? 0, 1]],
    })),
    gameId: play.game_id,
  };
}
