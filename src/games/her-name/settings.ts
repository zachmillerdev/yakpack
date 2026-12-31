// Her name's settings, shared by the browser and the Worker. The Daily roll call's server side is the shared daily
// code (worker/daily.ts), set up for Her name in worker/her-name-daily.ts.

/** The game's name in the daily tables (the `game` column) and in `games.game_type`. */
export const GAME = "her-name";
/** Rounds in each day's roll call. */
export const DAILY_ROUNDS = 5;
/** Seconds per round. */
export const ROUND_SECONDS = 30;

/**
 * Rarity tiers, by fame rank (scripts/her-name/fame.mjs) across the whole list: the top 300 are household names,
 * and so on. A name scores its tier's points in the Daily roll call (the same points as Wildcard's). `heart` is used
 * in the share text and badges.
 */
export const TIERS = [
  { upTo: 300, points: 10, label: "Household name", group: "Household names", heart: "🤍" },
  { upTo: 1_500, points: 20, label: "Familiar", group: "Familiar", heart: "🩷" },
  { upTo: 6_000, points: 35, label: "Under the radar", group: "Under the radar", heart: "❤️" },
  { upTo: 20_000, points: 60, label: "Deep cut", group: "Deep cuts", heart: "❤️‍🔥" },
  { upTo: Infinity, points: 100, label: "Hidden gem", group: "Hidden gems", heart: "💎" },
] as const;

export type TierIndex = 0 | 1 | 2 | 3 | 4;

/** The tier of the woman at this fame rank (0 = the best known). */
export function tierOf(rank: number): TierIndex {
  return TIERS.findIndex((t) => rank < t.upTo) as TierIndex;
}

/** Rooms with friends: up to this many players. */
export const MAX_PLAYERS = 8;
/** Rounds a room's game can have (the host picks). */
export const ROUND_COUNTS = [5, 10, 15] as const;
/** Seconds to answer in a room's round (the host picks). */
export const ANSWER_SECONDS = [30, 45, 60] as const;

/** How many of the categories a browser has played lately are remembered, for a room to pick others. */
export const SEEN_MAX = 120;

/** A round with no answer, in the share text. */
export const NO_ANSWER = "⬛";

/** The tier of a round's points (each tier scores its own), or null for no answer. */
export const tierOfPoints = (points: number): TierIndex | null => {
  const i = TIERS.findIndex((t) => t.points === points);
  return i < 0 ? null : (i as TierIndex);
};
