// The shapes of the site's API responses, shared by the Worker (which sends them) and the pages (which read them).

/** GET /api/me */
export interface Me {
  id: string;
  displayName: string | null;
}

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
