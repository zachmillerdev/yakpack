// Her name's settings, shared by the browser and the Worker. The Daily roll call's server side is the shared daily
// code (worker/daily.ts), set up for Her name in worker/her-name-daily.ts.

/** The game's name in the daily tables (the `game` column) and in `games.game_type`. */
export const GAME = "her-name";
/** Rounds in each day's roll call. */
export const DAILY_ROUNDS = 3;
/** Seconds per round. */
export const ROUND_SECONDS = 120;

/**
 * Rarity tiers, by fame rank (English Wikipedia page views) across the whole list: the top 300 are household names,
 * and so on. A name scores its tier's points in the Daily roll call. `heart` is used in the share text and badges.
 */
export const TIERS = [
  { upTo: 300, points: 1, label: "Household name", group: "Household names", heart: "🤍" },
  { upTo: 1_500, points: 2, label: "Familiar", group: "Familiar", heart: "🩷" },
  { upTo: 6_000, points: 3, label: "Under the radar", group: "Under the radar", heart: "❤️" },
  { upTo: Infinity, points: 5, label: "Deep cut", group: "Deep cuts", heart: "❤️‍🔥" },
] as const;

export type TierIndex = 0 | 1 | 2 | 3;

/** The tier of the woman at this fame rank (0 = the most read). */
export function tierOf(rank: number): TierIndex {
  return TIERS.findIndex((t) => rank < t.upTo) as TierIndex;
}

/** The most a round can plausibly score, for the server's sanity check (every name a deep cut, very fast typing). */
export const MAX_ROUND_POINTS = 2_000;
