// Offside's players and questions, built from Wikipedia by scripts/offside/build.mjs (never edited by hand).
// Shared by the browser and the server.
import PLAYERS_JSON from "./data/players.json";
import QUESTIONS_JSON from "./data/questions.json";
import { STATS, STAT_KEYS, answerPoints, count, score, type Stat } from "./settings";
import {
  filterHeading,
  filterLabel,
  fits,
  getFilter,
  isWindow,
  knowsTrait,
  seasonName,
  seasonRows,
  traitText,
  windowValue,
  type Filter,
  type Traits,
} from "./filters";

/** A footballer and their stats (see STATS). A stat the article doesn't give is 0 here, and listed in `unknown`. */
export type Player = {
  /** Its Wikipedia title: stable across rebuilds, so saved games can point at it. */
  id: string;
  name: string;
  unknown?: Stat[];
  /** What they are, for rounds with a filter (see filters.ts). */
  traits: Traits;
} & Record<Stat, number>;

/**
 * A round's one rule: a limit on another stat ("max 3 Premier League titles"; for the whole team in a Daily, for the one
 * player with friends), or a filter on what kind of player counts ("Spanish players only", by its id in filters.json).
 */
export type Rule = { limited: Stat; limit: number; filter?: undefined } | { filter: string; limited?: undefined; limit?: undefined };

/** A round as it's shown: what to get the most of, and its rule ("goals-titles-3", "goals-only-spanish"). */
export type Round = { id: string; most: Stat } & Rule;

/** A round with its best possible answer (a team in a Daily, one player with friends), by id, and its total. */
export type Question = Round & { best: string[]; bestScore: number };

type Row = [string, string | null, ...(number | null | Traits)[]];

export const PLAYERS: Player[] = (PLAYERS_JSON as Row[]).map(([id, name, ...rest]) => {
  const p = { id, name: name ?? id, traits: (rest[STAT_KEYS.length] ?? {}) as Traits } as Player;
  STAT_KEYS.forEach((key, i) => {
    const v = rest[i] as number | null;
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

/** What judging a pick needs: what counts, and the rule. */
export type Ruled = Pick<Round, "most"> & Rule;

/** A question as it's shown, without its best answer. */
export const roundOf = ({ best: _best, bestScore: _bestScore, ...round }: Question): Round => round as Round;

/** A round's filter, or null for one with a limit. */
export const filterOf = (q: Rule): Filter | null => (q.filter != null ? (getFilter(q.filter) ?? null) : null);

/**
 * What a pick counts for in a round: the stat it asks for, or in a round counting only some seasons ("2014–15 only"),
 * what they did in those seasons.
 */
export function statOf(p: Player, q: Ruled): number {
  const f = filterOf(q);
  return f && isWindow(f) ? windowValue(p.traits, f, q.most) : p[q.most];
}

/** The season a player scored the most goals in ("1994–95"), for rounds asking for the most goals in one season. */
export function bestSeasonName(p: Player): string | null {
  const by = new Map<number, number>();
  for (const r of seasonRows(p.traits)) by.set(r.season, (by.get(r.season) ?? 0) + r.goals);
  const best = [...by].reduce<[number, number] | null>((a, b) => (!a || b[1] > a[1] ? b : a), null);
  return best ? seasonName(best[0]) : null;
}

/** Whether a player can be picked for a round: what it counts, and its limit or filter, are known. */
export function knows(p: Player, q: Ruled): boolean {
  if (p.unknown?.includes(q.most)) return false;
  const f = filterOf(q);
  return f ? knowsTrait(p.traits, f) : !p.unknown?.includes(q.limited!);
}

/** Whether a pick counts: always under a limit (going over costs the team instead); with a filter, if it fits. */
export const pickFits = (p: Player, q: Rule) => {
  const f = filterOf(q);
  return !f || fits(p.traits, f);
};

/** "Most Premier League goals", "Most international caps" */
export const questionTitle = (q: Pick<Round, "most">) => `Most ${STATS[q.most].most}`;
/** The rule, as a round says it: "Max 3 Premier League titles", "Spanish players only". */
export const ruleText = (q: Rule) => {
  const f = filterOf(q);
  return f ? filterLabel(f) : `Max ${count(q.limit!, q.limited!)}`;
};
/** The heading over a pick's rule column: the limited stat ("PL titles"), or what the filter checks ("Nation"). */
export const ruleHeading = (q: Rule) => {
  const f = filterOf(q);
  return f ? filterHeading(f) : STATS[q.limited!].short;
};
/** A pick's rule column: its number of the limited stat ("3"), or its trait ("🇪🇸", "DEF", "1994"). */
export const ruleCell = (p: Player, q: Rule) => {
  const f = filterOf(q);
  return f ? traitText(p.traits, f) : p[q.limited!].toLocaleString("en-US");
};

/**
 * A Daily team's numbers: its `total` (every pick), how much of the limit it `used` (with a filter: how many picks don't
 * fit), its `score` and whether it's `offside`. Over a limit, the score shrinks (see `score`); with a filter, picks that
 * don't fit count for nothing.
 */
export function teamResult(team: Player[], q: Ruled): { total: number; used: number; score: number; offside: boolean } {
  const total = team.reduce((n, p) => n + statOf(p, q), 0);
  if (filterOf(q)) {
    const misfits = team.filter((p) => !pickFits(p, q));
    return { total, used: misfits.length, score: total - misfits.reduce((n, p) => n + statOf(p, q), 0), offside: misfits.length > 0 };
  }
  const used = team.reduce((n, p) => n + p[q.limited!], 0);
  return { total, used, score: score(total, used, q.limit!), offside: used > q.limit! };
}

/** With friends: a pick's points out of 100, against the best answer (see answerPoints). A pick that doesn't fit scores 0. */
export function pickPoints(p: Player, q: Question): number {
  if (filterOf(q)) return pickFits(p, q) ? answerPoints(statOf(p, q), 0, 0, q.bestScore) : 0;
  return answerPoints(p[q.most], p[q.limited!], q.limit!, q.bestScore);
}

/** What a pick adds to a team: what it counts, or nothing if it doesn't fit the filter. */
export const counted = (p: Player, q: Ruled) => (pickFits(p, q) ? statOf(p, q) : 0);

/** Whether a single pick is offside: over the limit on its own, or not fitting the filter. */
export const pickOffside = (p: Player, q: Rule) => (filterOf(q) ? !pickFits(p, q) : p[q.limited!] > q.limit!);

/** The players to search for a round: names only (their numbers stay hidden until picked), and only those it can judge. */
export const roundOptions = (q: Ruled) => PLAYERS.filter((p) => knows(p, q)).map((p) => ({ id: p.id, name: p.name, aliases: [] }));
