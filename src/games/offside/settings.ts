// Offside's rules, shared by the browser and the server: get the biggest number you can (goals, games) without going
// over a limit on another (titles, games, clubs). Go over and you're offside: your score shrinks.

/** Its name in the database (games.game_type, daily.game) and its address (/offside). */
export const GAME = "offside";

/** Players in a Daily team. */
export const TEAM_SIZE = 5;

/** With friends: up to this many players in a room, how many questions a game, and the seconds to answer each. */
export const MAX_PLAYERS = 8;
export const QUESTION_COUNTS = [3, 5, 10] as const;
export const ANSWER_SECONDS = [30, 45, 60] as const;

/** Days before a Daily question can come back (there are fewer questions than Slice's categories). */
export const REPEAT_WINDOW = 14;

export type Stat = "goals" | "games" | "titles" | "clubs";

/** How each stat is shown. */
export const STATS: Record<Stat, { emoji: string; one: string; many: string }> = {
  goals: { emoji: "⚽", one: "goal", many: "goals" },
  games: { emoji: "👕", one: "game", many: "games" },
  titles: { emoji: "🏆", one: "title", many: "titles" },
  clubs: { emoji: "🏟️", one: "club", many: "clubs" },
};

/** "3 titles", "1 club" */
export const count = (n: number, stat: Stat) => `${n.toLocaleString("en-US")} ${n === 1 ? STATS[stat].one : STATS[stat].many}`;

/**
 * How much of your score going over the limit costs, from 0 to 1. Under a small limit (titles, clubs) each one over
 * costs a quarter; under a big one (games) it's the share you went over by: 10% over costs 10%, double costs it all.
 */
export function penalty(used: number, limit: number): number {
  const over = Math.max(0, used - limit);
  if (!over) return 0;
  return Math.min(1, limit < SMALL_LIMIT ? over * PER_ONE_OVER : over / limit);
}

/** Limits under this cost PER_ONE_OVER for each one over (see penalty). */
export const SMALL_LIMIT = 5;
export const PER_ONE_OVER = 0.25;

/** Your score: the total, less the penalty for going over, to the nearest whole number. */
export const score = (total: number, used: number, limit: number) => Math.round(total * (1 - penalty(used, limit)));

/** What going over costs, in words for the limit bar: "Each title over costs 25%" or "Going over costs the share you're over by". */
export function penaltyRule(limited: Stat, limit: number): string {
  return limit < SMALL_LIMIT
    ? `Each ${STATS[limited].one} over costs ${PER_ONE_OVER * 100}% of your score`
    : `Going over costs the share you're over by`;
}

/**
 * How good one pick was, for its square: against the best possible team's average pick. 🟩 at least 75% of it, 🟨 at
 * least 40%, 🟥 less.
 */
export function pickBand(value: number, bestAverage: number): "high" | "middle" | "low" {
  const share = bestAverage ? value / bestAverage : 1;
  return share >= 0.75 ? "high" : share >= 0.4 ? "middle" : "low";
}

/**
 * With friends: an answer's points, out of 100. Its number (less any penalty for going over the limit) against the best
 * possible answer's: the best answer scores 100.
 */
export function answerPoints(value: number, used: number, limit: number, best: number): number {
  if (best <= 0) return 0;
  return Math.min(100, Math.round((100 * score(value, used, limit)) / best));
}
