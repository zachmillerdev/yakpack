// Offside's players and questions, built from Wikipedia by scripts/offside/build.mjs (never edited by hand).
// Shared by the browser and the server.
import PLAYERS_JSON from "./data/players.json";
import QUESTIONS_JSON from "./data/questions.json";
import { STATS, count, type Stat } from "./settings";

export interface Player {
  /** Its Wikipedia title: stable across rebuilds, so saved games can point at it. */
  id: string;
  name: string;
  goals: number;
  games: number;
  titles: number;
  clubs: number;
}

export interface Question {
  /** "goals-titles-3" */
  id: string;
  /** What to get the most of. */
  most: Stat;
  /** What's limited, and the limit (for the whole team in a Daily; for the one player with friends). */
  limited: Stat;
  limit: number;
  /** The best possible answer (a team in a Daily, one player with friends), by id, and its total. */
  best: string[];
  bestScore: number;
}

type Row = [string, string | null, number, number, number, number];

export const PLAYERS: Player[] = (PLAYERS_JSON as Row[]).map(([id, name, goals, games, titles, clubs]) => ({
  id,
  name: name ?? id,
  goals,
  games,
  titles,
  clubs,
}));
const BY_ID = new Map(PLAYERS.map((p) => [p.id, p]));
export const getPlayer = (id: string) => BY_ID.get(id);

const QUESTIONS = QUESTIONS_JSON as { daily: Question[]; friends: Question[] };
export const DAILY_QUESTIONS = QUESTIONS.daily;
export const FRIENDS_QUESTIONS = QUESTIONS.friends;
const DAILY_BY_ID = new Map(DAILY_QUESTIONS.map((q) => [q.id, q]));
export const getDailyQuestion = (id: string) => DAILY_BY_ID.get(id);

/** "Most Premier League goals" */
export const questionTitle = (q: Pick<Question, "most">) => `Most Premier League ${STATS[q.most].many}`;
/** "3 titles" (the limit) */
export const limitText = (q: Pick<Question, "limited" | "limit">) => count(q.limit, q.limited);
