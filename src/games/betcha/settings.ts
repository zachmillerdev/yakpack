// Betcha's rules, shared by the browser and the room server. Two players face off over a category: they take turns
// bidding how many they can name, until one says "Prove it!". The players sitting out bet on it, then after a 3-2-1
// the last bidder names them against the clock. Made it: they score their bid. Fell short: the one who called it does.

/** Its address (/betcha) and its name for rooms. */
export const GAME = "betcha";

/** A room holds 2 to 8 players: a face-off needs two. */
export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 8;
/** With this many players, each faces two others a round. With fewer, everyone faces everyone. */
export const TWO_EACH_FROM = 5;

/** How many rounds a game is, and the minutes to name them. */
export const ROUND_COUNTS = [1, 2, 3] as const;
export const NAME_MINUTES = [1, 2, 3] as const;

/** Each bid's time. Running out of it says "Prove it!" (or, with no bid yet, bids 1). */
export const BID_SECONDS = 10;
/** How long the players sitting out have to bet (it ends sooner once they all have, or passed). */
export const BET_SECONDS = 10;
/** A bet's points: won if right, lost if wrong. */
export const BET_POINTS = 2;
/** No clock shows while judging, but after this long (a judge who wandered off) whatever they've left counts. */
export const JUDGE_SECONDS = 300;
/** The highest bid in an open category (one with no list to count). */
export const OPEN_MAX_BID = 30;

/** Each face-off starts with who's playing and the category, for this long, before the bidding. */
export const INTRO_MS = 3200;
/** The 3-2-1 before naming starts. */
export const COUNTDOWN_MS = 3000;
/** "Time's up!" (or "Proved it!"), before the result shows. */
export const ENDING_MS = 1600;
/** The longest answer that's kept. */
export const ANSWER_MAX_CHARS = 40;
/** The TV's result: the "Time's up!" card, then the stamp and its lines. The host's Next waits for it. */
export const TV_RESULT_MS = ENDING_MS + 2400;
