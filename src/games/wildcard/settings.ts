// Wildcard's settings, shared by the browser and the Worker. The Daily hand's server side is the shared daily code
// (worker/daily.ts), set up for Wildcard in worker/wildcard-daily.ts.

/** The game's name in the daily tables (the `game` column) and in `games.game_type`. */
export const GAME = "wildcard";
/** Rounds (categories) in each day's hand. */
export const DAILY_ROUNDS = 5;
/** Seconds per round in the Daily. */
export const ROUND_SECONDS = 30;

/**
 * Tiers by how well known an animal is: its fame, 1,000 to 10,000 (under 1,000 for the barely read), a mix of how
 * readily people think of it, its Wikipedia views and how often books use its name (scripts/wildcard/fame.mjs). An
 * answer scores its tier's points. `square` is its square in the share text.
 */
export const TIERS = [
  { name: "Famous", points: 10, minFame: 7500, square: "⬜" },
  { name: "Common", points: 20, minFame: 5500, square: "🟦" },
  { name: "Rare", points: 35, minFame: 3000, square: "🟪" },
  { name: "Exotic", points: 60, minFame: 1250, square: "🟥" },
  { name: "Wildcard", points: 100, minFame: 0, square: "🃏" },
] as const;

/** A round with no answer, in the share text. */
export const NO_ANSWER_SQUARE = "⬛";

export type TierIndex = 0 | 1 | 2 | 3 | 4;

/** The views a day where each tier starts (Exotic, Rare, Common, Famous) for an animal that goes by its views alone. */
const TIER_VIEWS = [40, 200, 1000, 2000];
/** The views a day from which an animal is worth rating (scripts/wildcard/rate.mjs): under it, it's a Wildcard. */
export const RATED_VIEWS = TIER_VIEWS[0];

/** The fame of an animal nobody has rated (breeds, and all the barely read ones), from its views a day alone. */
export function fameOfViews(views: number): number {
  const fames = TIERS.slice(0, 4).map((t) => t.minFame);
  fames.reverse();
  if (views < TIER_VIEWS[0]) return Math.round((views / TIER_VIEWS[0]) * fames[0]);
  // Between two tiers' starts, or on past the last one at the same rate.
  const i = Math.min(TIER_VIEWS.filter((v) => views >= v).length, TIER_VIEWS.length - 1) - 1;
  const along = Math.log(views / TIER_VIEWS[i]) / Math.log(TIER_VIEWS[i + 1] / TIER_VIEWS[i]);
  return Math.min(10_000, Math.round(fames[i] + along * (fames[i + 1] - fames[i])));
}

/**
 * An animal's tier from its fame. Some categories have their own cutoffs (`cutoffs`, the least fame for Famous,
 * Common, Rare and Exotic): breed lists, and those with too few easy answers.
 */
export function tierOf(fame: number, cutoffs?: readonly number[]): TierIndex {
  const mins = cutoffs ?? TIERS.slice(0, 4).map((t) => t.minFame);
  const i = mins.findIndex((min) => fame >= min);
  return (i < 0 ? 4 : i) as TierIndex;
}

/** The most a round can score. */
export const MAX_ROUND_POINTS = TIERS[4].points;

/** Rooms with friends: up to this many players. */
export const MAX_PLAYERS = 8;
/** Rounds a room's game can have (the host picks). */
export const ROUND_COUNTS = [5, 10, 15] as const;
/** Seconds to answer in a room's round (the host picks); 0 is no limit (a round waits for everyone). */
export const ANSWER_SECONDS = [30, 45, 60, 0] as const;
/** Points an answer can score: a tier's, or 0 for none. */
export const ANSWER_POINTS: readonly number[] = [0, ...TIERS.map((t) => t.points)];
/** The tier of an answer's points (null for no answer). */
export const tierOfPoints = (points: number): TierIndex | null => {
  const i = TIERS.findIndex((t) => t.points === points);
  return i < 0 ? null : (i as TierIndex);
};

/**
 * A card's suit, in its corners: the animal's group. An animal takes the first suit whose groups (category ids) it's
 * in; anything in none is a star. Sent with a room's answers, so the TV (which never loads the animal list) can draw it.
 */
export const SUITS = [
  { suit: "paw", groups: ["mammal", "prehistoric-mammal", "dog-breed", "cat-breed", "horse-breed"] },
  { suit: "feather", groups: ["bird"] },
  { suit: "fish", groups: ["fish", "shark", "ray"] },
  { suit: "frog", groups: ["amphibian"] },
  { suit: "scale", groups: ["reptile", "dinosaur", "prehistoric-reptile"] },
  { suit: "bug", groups: ["insect"] },
  { suit: "spider", groups: ["arachnid", "spider"] },
  { suit: "crab", groups: ["crustacean"] },
  { suit: "shell", groups: ["mollusc"] },
  { suit: "star", groups: [] },
] as const;

export type Suit = (typeof SUITS)[number]["suit"];

export const isSuit = (s: unknown): s is Suit => SUITS.some((x) => x.suit === s);
