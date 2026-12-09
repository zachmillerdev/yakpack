// Wildcard's settings, shared by the browser and the Worker. The Daily hand's server side is the shared daily code
// (worker/daily.ts), set up for Wildcard in worker/wildcard-daily.ts.

/** The game's name in the daily tables (the `game` column) and in `games.game_type`. */
export const GAME = "wildcard";
/** Rounds (categories) in each day's hand. */
export const DAILY_ROUNDS = 5;
/** Seconds per round in the Daily. */
export const ROUND_SECONDS = 30;

/**
 * Tiers by how well known an animal is: the median daily views of its English Wikipedia article last month. An answer
 * scores its tier's points. `square` is its square in the share text.
 */
export const TIERS = [
  { name: "Famous", points: 10, minViews: 2000, square: "⬜" },
  { name: "Common", points: 20, minViews: 1000, square: "🟦" },
  { name: "Rare", points: 35, minViews: 200, square: "🟪" },
  { name: "Exotic", points: 60, minViews: 40, square: "🟥" },
  { name: "Wildcard", points: 100, minViews: 0, square: "🃏" },
] as const;

/** A round with no answer, in the share text. */
export const NO_ANSWER_SQUARE = "⬛";

export type TierIndex = 0 | 1 | 2 | 3 | 4;

/**
 * An animal's tier from its views. Breed lists have their own cutoffs (`cutoffs`, the least views for Famous,
 * Common, Rare and Exotic), since dog, horse and cat breeds are read very differently.
 */
export function tierOf(views: number, cutoffs?: readonly number[]): TierIndex {
  const mins = cutoffs ?? TIERS.slice(0, 4).map((t) => t.minViews);
  const i = mins.findIndex((min) => views >= min);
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
