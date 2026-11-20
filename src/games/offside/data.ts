// Offside's players and questions, built from Wikipedia by scripts/offside/build.mjs (never edited by hand).
// Shared by the browser and the server.
import PLAYERS_JSON from "./data/players.json";
import QUESTIONS_JSON from "./data/questions.json";
import { STATS, STAT_KEYS, count, type Stat } from "./settings";

/** A footballer and their stats (see STATS). A stat the article doesn't give is 0 here, and listed in `unknown`. */
export type Player = {
  /** Its Wikipedia title: stable across rebuilds, so saved games can point at it. */
  id: string;
  name: string;
  unknown?: Stat[];
} & Record<Stat, number>;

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

type Row = [string, string | null, ...(number | null)[]];

export const PLAYERS: Player[] = (PLAYERS_JSON as Row[]).map(([id, name, ...stats]) => {
  const p = { id, name: name ?? id } as Player;
  STAT_KEYS.forEach((key, i) => {
    const v = stats[i];
    p[key] = v ?? 0;
    if (v == null) (p.unknown ??= []).push(key);
  });
  return p;
});
const BY_ID = new Map(PLAYERS.map((p) => [p.id, p]));
export const getPlayer = (id: string) => BY_ID.get(id);

const QUESTIONS = QUESTIONS_JSON as { daily: Question[]; friends: Question[] };
export const DAILY_QUESTIONS = QUESTIONS.daily;
export const FRIENDS_QUESTIONS = QUESTIONS.friends;
const DAILY_BY_ID = new Map(DAILY_QUESTIONS.map((q) => [q.id, q]));
export const getDailyQuestion = (id: string) => DAILY_BY_ID.get(id);

/** Whether a player can be picked for a round: both its stats are known. */
export const knows = (p: Player, q: Pick<Question, "most" | "limited">) => !p.unknown?.includes(q.most) && !p.unknown?.includes(q.limited);

/** "Most Premier League goals", "Most international caps" */
export const questionTitle = (q: Pick<Question, "most">) => `Most ${STATS[q.most].most}`;
/** "3 Premier League titles" (the limit) */
export const limitText = (q: Pick<Question, "limited" | "limit">) => count(q.limit, q.limited);

/** The players to search for a round: names only (their numbers stay hidden until picked), and only those whose two stats are known. */
export const roundOptions = (q: Pick<Question, "most" | "limited">) =>
  PLAYERS.filter((p) => knows(p, q)).map((p) => ({ id: p.id, name: p.name, aliases: [] }));
