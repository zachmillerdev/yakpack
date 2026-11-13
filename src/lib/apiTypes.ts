// The shapes of the site's API responses, shared by the Worker (which sends them) and the pages (which read them).

/** GET /api/me */
export interface Me {
  id: string;
  displayName: string | null;
}

/** A like or dislike on a game category. */
export type CategoryVote = "like" | "dislike";

/** GET /api/me/votes?type=slice: the visitor's votes in one game, by category id. */
export type MyVotes = Record<string, CategoryVote>;

/** GET /api/me/games: one of the visitor's finished games. */
export interface MyGame {
  id: string;
  gameType: string;
  settings: unknown;
  finishedAt: number;
  score: number | null;
  place: number | null;
  playerCount: number;
  /**
   * Daily games only: where your score ranks among everyone who played that day's daily, as "top N%"
   * (1 = the best). Null for other games, or when you're the only one so far.
   */
  topPercent: number | null;
}

/** GET /api/games/:id: one finished Ballpark game. Players are numbered rather than identified. */
export interface BallparkGameResult {
  id: string;
  gameType: "ballpark";
  settings: { rounds: number; timer: number };
  startedAt: number;
  finishedAt: number;
  players: { player: number; name: string; score: number; place: number; isYou: boolean }[];
  questions: {
    position: number;
    questionId: string;
    prompt: string;
    unit: string;
    answer: number;
    guesses: { player: number; guess: number | null; pick?: string; points: number }[];
  }[];
}

/**
 * GET /api/games/:id for a finished Slice game: the standings, and each category with who found each answer.
 * Players are numbered rather than identified. `colors` gives each player's slice color (0–7) by name, including
 * anyone who found answers but isn't in `players` (players without a session aren't saved).
 */
export interface SliceGameResult {
  id: string;
  gameType: "slice";
  /** `lives` is missing for games played before lives existed. */
  settings: { rounds: number; timer: number; lives?: number };
  startedAt: number;
  finishedAt: number;
  players: { player: number; name: string; score: number; place: number; isYou: boolean }[];
  colors: Record<string, number>;
  categories: {
    id: string;
    title: string;
    measure: string;
    people: boolean;
    source: { label: string; url: string };
    /** Biggest first. `foundBy` is the finder's name, or null if nobody found it. */
    answers: { id: string; label: string; valueText: string; points: number; foundBy: string | null }[];
  }[];
}

export type GameResult = BallparkGameResult | SliceGameResult;
