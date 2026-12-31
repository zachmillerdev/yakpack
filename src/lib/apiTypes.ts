// The shapes of the site's API responses, shared by the Worker (which sends them) and the pages (which read them).
import type { Player as OffsidePlayerData, Round as OffsideRound } from "../games/offside/data";
import type { ShownPick as OffsidePick } from "../games/offside/protocol";
import type { Suit as WildcardSuit } from "../games/wildcard/settings";

/** GET /api/me */
export interface Me {
  id: string;
  displayName: string | null;
  /** Set when signed in with Google: the account's name and email (for the account menu). */
  account: { name: string | null; email: string | null } | null;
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
   * Daily games only: where your score ranks among everyone who played that day's daily, as "Top N%" (1 = the
   * best; see topPercent in src/lib/daily). Null for other games, or when you're the only one so far.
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
  /**
   * `lives` is missing for games played before lives existed. `mode` is "turns" for games saved before race mode;
   * `raceTimer` (seconds per category) is set for races only.
   */
  settings: { rounds: number; timer: number; lives?: number; mode: "turns" | "race" | "daily"; raceTimer?: number };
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

/** One Her name roll call: each round's category, points and the women named (Wikidata numbers, in order named). */
export interface HerNameGameResult {
  id: string;
  gameType: "her-name";
  day: string;
  number: number;
  total: number;
  finishedAt: number;
  isYou: boolean;
  rounds: { category: string; title: string; points: number; named: number[] }[];
}

/** One Wildcard Daily hand: each round's category, the animal that counted (or null) and its points. */
export interface WildcardGameResult {
  id: string;
  gameType: "wildcard";
  mode?: "daily";
  day: string;
  number: number;
  total: number;
  finishedAt: number;
  isYou: boolean;
  rounds: {
    category: string;
    title: string;
    animal: number | null;
    name: string | null;
    points: number;
    suit?: WildcardSuit;
  }[];
}

/**
 * One Dibs game, Daily or with friends: the grid, every word found (with who found it, by name), and the best words
 * nobody found. Players are numbered rather than identified.
 */
export interface DibsGameResult {
  id: string;
  gameType: "dibs";
  mode: "daily" | "friends";
  /** The Daily's day and number (Daily only). */
  day?: string;
  number?: number;
  size: number;
  seconds: number;
  finishedAt: number;
  letters: string;
  theme: string;
  hidden: string;
  players: { player: number; name: string; score: number; place: number; isYou: boolean; color: number }[];
  /** In the order found. */
  /** `color`: the finder's colour, 0–7 (with friends). */
  words: { word: string; points: number; theme: boolean; hidden: boolean; by: string; color?: number }[];
  /** Who found the hidden word (a name), or null. */
  hiddenBy: string | null;
  missed: { word: string; points: number; theme: boolean }[];
}

/** GET /api/dibs/stats: your Dibs games with friends (with at least one other player), and your 1st, 2nd and 3rd places. */
export interface DibsStats {
  played: number;
  first: number;
  second: number;
  third: number;
}

/** One player in an Offside game, with every stat and trait (the round says which count). */
export type OffsidePlayer = OffsidePlayerData;

/**
 * One Offside Daily: the question, your team in pick order, your score (offside picks score nothing), and the best
 * possible team.
 */
export interface OffsideGameResult {
  id: string;
  gameType: "offside";
  mode: "daily";
  day: string;
  number: number;
  finishedAt: number;
  isYou: boolean;
  question: OffsideRound;
  picks: OffsidePlayer[];
  /**
   * Your team's total (every pick), how much of the limit its onside picks used (with a filter: how many picks don't
   * fit), which picks were offside and whether any was, and your score (as saved: games from before offside picks
   * scored nothing kept the old penalty).
   */
  total: number;
  used: number;
  offsidePicks: boolean[];
  offside: boolean;
  score: number;
  best: OffsidePlayer[];
  bestScore: number;
}

/** One Offside game with friends: the standings, and each question with everyone's pick and its points out of 100. */
export interface OffsideFriendsResult {
  id: string;
  gameType: "offside";
  mode: "friends";
  finishedAt: number;
  players: { name: string; score: number; place: number; isYou: boolean }[];
  questions: {
    question: OffsideRound;
    best: OffsidePick | null;
    /** Best first. */
    answers: { name: string; pick: OffsidePick | null; points: number }[];
  }[];
}

/** One Wildcard game with friends: the standings, and each round's answers (by name), best first. */
export interface WildcardFriendsResult {
  id: string;
  gameType: "wildcard";
  mode: "friends";
  finishedAt: number;
  players: { name: string; score: number; place: number; isYou: boolean }[];
  rounds: {
    category: string;
    title: string;
    answers: { name: string; animal: number | null; animalName: string | null; points: number }[];
  }[];
}

/** One Her name game with friends: the standings, and each round's answers (by name), best first. */
export interface HerNameFriendsResult {
  id: string;
  gameType: "her-name";
  mode: "friends";
  finishedAt: number;
  players: { name: string; score: number; place: number; isYou: boolean }[];
  rounds: {
    category: string;
    title: string;
    /** `woman`: her Wikidata number, or null for no answer. */
    answers: { name: string; woman: number | null; womanName: string | null; points: number; isYou: boolean }[];
  }[];
}

export type GameResult =
  | BallparkGameResult
  | SliceGameResult
  | HerNameGameResult
  | HerNameFriendsResult
  | DibsGameResult
  | OffsideGameResult
  | OffsideFriendsResult
  | WildcardGameResult
  | WildcardFriendsResult;

// ── Daily modes (Slice's Daily pie so far; see src/lib/daily) ──────────

/** [score, players] pairs: how many players got each score. */
export type DailyScoreCounts = [number, number][];

/** Your play of one day's daily. */
export interface DailyPlay {
  /** The final score (for Slice, 0–500), or null while you're still playing. */
  total: number | null;
  finished: boolean;
  /** Your "Top N%" among everyone who's finished that day's pie, once you've finished. */
  top: number | null;
  /** The saved game, once you've finished (Dibs' home card shows its grid). */
  gameId?: string | null;
}

/** GET /api/<game>/daily: today's daily, and how you're doing with it. */
export interface DailyToday {
  day: string;
  number: number;
  /** When the next pie starts (ms since 1970). */
  nextAt: number;
  /** How many people have finished today's. */
  players: number;
  /** Your play, or null if you haven't started. */
  play: DailyPlay | null;
  /** Days in a row you've played the daily on its own day (today, or up to yesterday if today's isn't done yet). */
  streak: number;
}

/** GET /api/daily: today's daily in every game, for Yak Pack's home page. */
export interface DailyOverview {
  day: string;
  /** In Yak Pack's order. `game` is the game's address, like "her-name". */
  games: { game: string; number: number; status: "not_played" | "started" | "finished" }[];
  /** Days in a row you've finished at least one daily on its day (today, or up to yesterday if you haven't yet today). */
  streak: number;
}

/** GET /api/<game>/daily/leftovers: every day so far (today's included), newest first, with your play if you've played it. */
export interface DailyLeftover {
  day: string;
  number: number;
  play: DailyPlay | null;
}

/** GET /api/<game>/daily/:day/results */
export type DailyResults =
  | { status: "not_found" }
  | {
      status: "not_played";
      day: string;
      number: number;
      /** Whether you've played any of this game's dailies before (then How it works is skipped). */
      playedBefore?: boolean;
    }
  | { status: "in_progress"; day: string; number: number }
  | {
      status: "finished";
      day: string;
      number: number;
      total: number;
      /** Everyone's totals, including yours. */
      counts: DailyScoreCounts;
      /** Each item (for Slice, each category), in play order. */
      items: {
        id: string;
        title: string;
        /** Your score in it (for Slice, 0–100 points). */
        score: number;
        /** Everyone's points in it, including yours. */
        counts: DailyScoreCounts;
      }[];
      /** The saved game (for Slice, the page with every pie and its answers). */
      gameId: string | null;
    };
