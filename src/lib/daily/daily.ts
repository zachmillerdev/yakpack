// Daily modes, for any game (Slice's Daily pie so far): the same puzzle for everyone each day, with percentiles
// against everyone who played it. This file has what doesn't depend on the game: days, picking a day's items
// without recent repeats, and the percentile and curve math. Each game's own settings live with the game (like
// src/games/slice/dailySettings.ts). Shared by the browser and the Worker (tested in daily.test.ts); keep it free of
// browser- and Worker-only code. The server side is worker/daily.ts.
import { shuffle } from "../shuffle";

/** An item (a category, a question) used in a daily can't come back for this many days. */
export const REPEAT_WINDOW_DAYS = 21;
/** Days roll over at midnight in this time zone. */
export const DAILY_TIME_ZONE = "America/Chicago";

export const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

// ── Dates ─────────────────────────────────────────────────────────────────

const dayFormat = new Intl.DateTimeFormat("en-CA", { timeZone: DAILY_TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit" });

/** The daily's day (its date in US Central time) at a moment, like "2026-11-15". */
export function dailyDay(at: number = Date.now()): string {
  return dayFormat.format(new Date(at));
}

/** A day plus `n` days ("2026-11-30" + 1 → "2026-12-01"). */
export function addDays(day: string, n: number): string {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Whole days from `a` to `b` (positive if `b` is later). */
export function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86_400_000);
}

/** When the next day's daily starts (midnight Central), as ms since 1970. */
export function nextDailyAt(now: number = Date.now()): number {
  const tomorrow = addDays(dailyDay(now), 1);
  // Midnight Central is 05:00 or 06:00 UTC depending on daylight saving time: take whichever is the real one.
  for (const hour of [5, 6]) {
    const t = Date.parse(`${tomorrow}T0${hour}:00:00Z`);
    if (dailyDay(t) === tomorrow && dailyDay(t - 1) !== tomorrow) return t;
  }
  return Date.parse(`${tomorrow}T06:00:00Z`);
}

/** "Sat, Nov 15" */
export function shortDate(day: string): string {
  return new Date(`${day}T12:00:00Z`).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });
}

/** "Saturday, November 15" */
export function longDate(day: string): string {
  return new Date(`${day}T12:00:00Z`).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" });
}

/** A game with a daily mode. */
export interface DailyGame {
  /** Its name in the daily tables (the `game` column), like "slice". */
  game: string;
  /** How many items (categories, questions) each day has. */
  perDay: number;
  /** Every item that can be picked, by id. */
  itemIds: () => string[];
  /** An item's title, for the results page. */
  title: (id: string) => string;
  /**
   * Items in the same group overlap a lot (Singers, Pop singers), so a day never gets two of them. An item can be in
   * several groups (its topic, and "country pick list"): a day gets at most one of each.
   */
  group?: (id: string) => string | string[] | undefined;
  /**
   * For items that stand for many (Ballpark's generated questions, like "iq:"): `concrete` turns a picked one into a
   * specific item for that day (like "iq:130"), and `poolId` turns that back into the item it came from, so a recent
   * one still counts as recent. Leave both out when items are used as they are. `recent` holds the specific items used
   * within `concreteRepeatWindow` days (REPEAT_WINDOW_DAYS if not given; it can be longer, as for Her name's letters),
   * each with how many days away it is, for picking one that hasn't been.
   */
  concrete?: (id: string, recent: Map<string, number>) => string;
  /**
   * Whether an item can be picked for a day, given the specific items near it (as for `concrete`): for a rule the
   * repeat window can't say, like Offside's prompts. If none can, any can.
   */
  fits?: (id: string, recent: Map<string, number>) => boolean;
  concreteRepeatWindow?: number;
  poolId?: (id: string) => string;
  /**
   * Days before an item can come back, if not REPEAT_WINDOW_DAYS (for a game with only a few items, like Dibs' 12 themes).
   * A function when some items come back sooner than others (by the pool's id, for concrete ones).
   */
  repeatWindow?: number | ((id: string) => number);
  /**
   * Which place in the day (0 to perDay - 1) an item goes in, for a game whose days go in a set order (Her name: easy,
   * medium, hard). Each place gets one of its own items. Leave out for any order.
   */
  slot?: (id: string) => number;
  /** How likely an item is to be picked, against the others (1 if not given): Slice evens out its topics with it. */
  weight?: (id: string) => number;
  /**
   * Items that feel alike though they're about different things (Slice's "Countries with the most…"). A day gets at
   * most one of a family, and a family used within `familyWindow` days of a day isn't picked for it, unless there's no
   * other way to fill it.
   */
  family?: (id: string) => string | undefined;
  familyWindow?: number;
}

/** Days before an item (a concrete one's pool) can come back, REPEAT_WINDOW_DAYS at most. */
export function repeatWindowOf(g: DailyGame, id: string): number {
  const days = typeof g.repeatWindow === "function" ? g.repeatWindow(id) : g.repeatWindow;
  return Math.min(days ?? REPEAT_WINDOW_DAYS, REPEAT_WINDOW_DAYS);
}

// ── Picking a day's items ───────────────────────────────────────────────

/**
 * Pick `count` items (a game's categories or questions, by id) at random, leaving out any in `recent` (used in a
 * daily within REPEAT_WINDOW_DAYS, each with how many days away its nearest use is). Only if there aren't enough fresh
 * ones does it fall back to recent ones, the furthest away first, so a game with few items doesn't repeat yesterday's.
 * With `group`, it never picks two items from the same group (unless there's no other way to fill the day).
 * `random` returns [0, 1).
 */
export function pickDailyItems(
  ids: string[],
  recent: Map<string, number>,
  count: number,
  random: () => number = Math.random,
  group: (id: string) => string | string[] | undefined = () => undefined,
  weight?: (id: string) => number,
): string[] {
  const order = freshFirst(ids, recent, random, weight);
  const picked: string[] = [];
  const groups = new Set<string>();
  for (const id of order) {
    if (picked.length === count) break;
    const keys = [group(id) ?? []].flat();
    if (keys.some((k) => groups.has(k))) continue;
    picked.push(id);
    keys.forEach((k) => groups.add(k));
  }
  // Not enough without repeating a group: fill up anyway.
  for (const id of order) if (picked.length < count && !picked.includes(id)) picked.push(id);
  return picked;
}

/**
 * The items shuffled, the ones not used lately first, then the recent ones, the furthest away first. With `weight`, a
 * heavier item tends to come earlier (twice the weight, twice the chance of coming first).
 */
function freshFirst(ids: string[], recent: Map<string, number>, random: () => number, weight?: (id: string) => number): string[] {
  const mix = (items: string[]) => {
    if (weight) {
      // Each item's key is an exponential draw with its weight as the rate: sorting by it is a weighted shuffle.
      const key = new Map(items.map((id) => [id, -Math.log(1 - random()) / weight(id)]));
      return [...items].sort((a, b) => key.get(a)! - key.get(b)!);
    }
    return shuffle(items, random);
  };
  const stale = mix(ids.filter((id) => recent.has(id))).sort((a, b) => recent.get(b)! - recent.get(a)!);
  return [...mix(ids.filter((id) => !recent.has(id))), ...stale];
}

/**
 * Like pickDailyItems, but one item for each of `count` places in order, each from the items whose `slot` is that
 * place (Her name: an easy category, then a medium one, then a hard one). The places are filled together: a day of
 * items all fresh with no group twice, if there is one (filling them one at a time could leave a later place with only
 * fresh items whose group an earlier pick took, and so a recent one). Otherwise a place by place fill that avoids a
 * repeated group first, then recent items, and repeats a group only when a place has no other way to be filled.
 */
export function pickDailySlots(
  ids: string[],
  recent: Map<string, number>,
  count: number,
  slot: (id: string) => number,
  random: () => number = Math.random,
  group: (id: string) => string | string[] | undefined = () => undefined,
): string[] {
  const keysOf = (id: string) => [group(id) ?? []].flat();
  const orders = Array.from({ length: count }, (_, s) =>
    freshFirst(
      ids.filter((id) => slot(id) === s),
      recent,
      random,
    ),
  );

  // Every place fresh, with no group twice: tried in each place's shuffled order, so any such day can come up.
  const fresh = (s: number, taken: Set<string>): string[] | null => {
    if (s === count) return [];
    for (const id of orders[s]) {
      if (recent.has(id)) break; // The rest of this order is recent.
      const keys = keysOf(id);
      if (keys.some((k) => taken.has(k))) continue;
      const rest = fresh(s + 1, new Set([...taken, ...keys]));
      if (rest) return [id, ...rest];
    }
    return null;
  };
  const day = fresh(0, new Set());
  if (day) return day;

  const groups = new Set<string>();
  const picked: string[] = [];
  for (const order of orders) {
    const id = order.find((x) => !keysOf(x).some((k) => groups.has(k))) ?? order[0];
    if (id == null) continue;
    picked.push(id);
    keysOf(id).forEach((k) => groups.add(k));
  }
  return picked;
}

// ── Percentiles and the curve ───────────────────────────────────────────

/** How many players got each score: [score, players] pairs. */
export type ScoreCounts = [number, number][];

/**
 * Where a score ranks among everyone else's, as "Top N%" (1–100): 100 minus the share of the other players you beat
 * or tied, so everyone on the same score gets the same, best rank (a perfect 100 is always Top 1%). Your own play is in
 * `counts` (and left out of the comparison). Beat or tie everyone: Top 1% (never 0); lose to everyone: Top 100%. Null
 * when there's nobody else yet.
 */
export function topPercent(counts: ScoreCounts, score: number): number | null {
  let total = 0;
  let below = 0;
  let same = 0;
  for (const [s, n] of counts) {
    total += n;
    if (s < score) below += n;
    else if (s === score) same += n;
  }
  const others = total - 1;
  if (others <= 0) return null;
  const beaten = below + Math.max(0, same - 1);
  return Math.min(100, Math.max(1, Math.round(100 - (beaten / others) * 100)));
}

/** A number of players, short from a thousand: 987, "2.4k", "13k", "1.2m". */
export function shortCount(n: number): string {
  return new Intl.NumberFormat("en-US", { notation: "compact" }).format(n).toLowerCase();
}

/** The line under a daily's card: "2.4k played today". Empty while it's 0, so a quiet morning doesn't read "0 played". */
export function playedLine({ players }: { players: number }): string {
  return players > 0 ? `${shortCount(players)} played today` : "";
}

/** How many players there are in `counts`. */
export function playerCount(counts: ScoreCounts): number {
  return counts.reduce((sum, [, n]) => sum + n, 0);
}

/**
 * How much to smooth a curve of these scores (the bandwidth, in points): Silverman's rule of thumb, which narrows as
 * more players come in and as scores bunch up, made sharper (×0.4) so separate clumps of players show as
 * separate humps, and kept between 2% and 6% of `max` (4% and 8% for a single category, whose scores come in bigger
 * steps) so it's never spiky or a featureless blob.
 */
export function curveBandwidth(counts: ScoreCounts, max: number): number {
  const n = counts.reduce((sum, [, c]) => sum + c, 0);
  const coarse = max <= 100;
  const lo = max * (coarse ? 0.04 : 0.02);
  const hi = max * (coarse ? 0.08 : 0.06);
  if (n < 2) return hi;
  const mean = counts.reduce((sum, [s, c]) => sum + s * c, 0) / n;
  const sd = Math.sqrt(counts.reduce((sum, [s, c]) => sum + c * (s - mean) ** 2, 0) / (n - 1));
  // The middle half's spread, so a few far-off scores don't widen everything.
  const sorted = counts.filter(([, c]) => c > 0).sort((a, b) => a[0] - b[0]);
  const at = (q: number) => {
    let seen = 0;
    for (const [s, c] of sorted) {
      seen += c;
      if (seen >= q * n) return s;
    }
    return sorted[sorted.length - 1][0];
  };
  const iqr = at(0.75) - at(0.25);
  const spread = iqr > 0 ? Math.min(sd, iqr / 1.34) : sd;
  const h = 0.4 * 0.9 * spread * n ** -0.2;
  return Math.min(hi, Math.max(lo, h || hi));
}

/**
 * A smooth curve of how scores spread out (a kernel density estimate), as `steps + 1` points [score, height] from 0 to
 * `max`, with the tallest point at height 1. `bandwidth` is how much each score is smoothed out, in points (by
 * default, curveBandwidth).
 */
export function scoreCurve(counts: ScoreCounts, max: number, bandwidth = curveBandwidth(counts, max), steps = 100): [number, number][] {
  const points: [number, number][] = [];
  for (let i = 0; i <= steps; i++) {
    const x = (i / steps) * max;
    let y = 0;
    for (const [s, n] of counts) {
      const z = (x - s) / bandwidth;
      y += n * Math.exp(-0.5 * z * z);
    }
    points.push([x, y]);
  }
  const top = Math.max(...points.map(([, y]) => y));
  return top > 0 ? points.map(([x, y]) => [x, y / top]) : points;
}

/** Green, yellow or red for a "Top N%": the top third, the middle third, the bottom third. Null (the first player): green. */
export function topBand(top: number | null): "high" | "middle" | "low" {
  if (top == null) return "high";
  return top <= 33 ? "high" : top <= 66 ? "middle" : "low";
}
