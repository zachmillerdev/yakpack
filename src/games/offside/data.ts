// Offside's players and questions, built from Transfermarkt by scripts/offside/build.mjs (never edited by hand).
// Shared by the browser and the server.
import PLAYERS_JSON from "./data/players.json";
import QUESTIONS_JSON from "./data/questions.json";
import type { PickOption } from "../../lib/pick";
import { searchList } from "./search";
import { FIRST_SEASON, STATS, STAT_KEYS, answerPoints, count, type Stat } from "./settings";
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

/** A footballer and their stats (see STATS). A stat we don't know is 0 here, and listed in `unknown`. */
export type Player = {
  /** Their Transfermarkt id: stable across rebuilds, so saved games can point at it. */
  id: string;
  name: string;
  unknown?: Stat[];
  /** What they are, for rounds with a filter (see filters.ts). */
  traits: Traits;
} & Record<Stat, number>;

/**
 * A round's one rule: a limit on another stat ("max 3 league titles"; for the whole team in a Daily, for the one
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
/**
 * What a new Daily is picked from. Rounds with a max on clubs are retired: "Max 7 clubs" adds up how many each player has
 * had, but reads like 7 different ones. (With friends you pick one player, so it can only mean one thing.)
 */
export const DAILY_QUESTIONS = QUESTIONS.daily.filter((q) => q.limited !== "clubs");
export const FRIENDS_QUESTIONS = QUESTIONS.friends;
// Retired ones too, so past days that used them still open and play.
const DAILY_BY_ID = new Map(QUESTIONS.daily.map((q) => [q.id, q]));
export const getDailyQuestion = (id: string) => DAILY_BY_ID.get(id);

/** What judging a pick needs: what counts, and the rule. */
export type Ruled = Pick<Round, "most"> & Rule;

/**
 * What a round's stat is about, so a Daily or a room's game doesn't keep coming back to the same one: goals, appearances
 * and assists have a kind each, other stats are grouped (Europe, honours, cards, money…), and rounds about a club
 * ("Played for Inter", "Real Madrid only"), a league ("Never played in the Premier League", "La Liga only") or some
 * seasons ("2014–15 only", "Before turning 21") are three more kinds, whatever they count.
 */
const STAT_KINDS: Record<Stat, string> = {
  goals: "goals",
  games: "games",
  assists: "assists",
  titles: "honours",
  clTitles: "honours",
  clApps: "europe",
  clGoals: "europe",
  cleanSheets: "keepers",
  wins: "wins",
  hatTricks: "big seasons",
  tenGoalSeasons: "big seasons",
  bestSeason: "big seasons",
  clubs: "games",
  seasons: "games",
  yellows: "cards",
  penalties: "goal types",
  headers: "goal types",
  fees: "money",
  peakValue: "money",
};
export function kindOf(q: Round): string {
  const f = filterOf(q);
  if (f?.trait === "club" || (f?.trait === "window" && f.club)) return "club";
  if (f?.trait === "league" || f?.trait === "notLeague" || (f?.trait === "window" && f.league)) return "league";
  if (f && isWindow(f)) return "seasons";
  return STAT_KINDS[q.most];
}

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

/** The season a player scored the most goals in ("2015–16"), for rounds asking for the most goals in one season. */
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

/** "Most league goals", "Most Champions League appearances" */
/** Under every question, since the stats start there ("Stats since 2012–13."). */
export const STATS_SINCE = `Stats since ${seasonName(FIRST_SEASON)}.`;
export const questionTitle = (q: Pick<Round, "most">) => `Most ${STATS[q.most].most}`;
/** The rule, as a round says it: "Max 3 league titles", "Spanish players only". */
export const ruleText = (q: Rule) => {
  const f = filterOf(q);
  return f ? filterLabel(f) : `Max ${count(q.limit!, q.limited!)}`;
};
/** The heading over a pick's rule column: the limited stat ("titles"), or what the filter checks ("Nation"). */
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
 * Which of a Daily team's picks (in pick order) are offside: one that doesn't fit the filter, or one that would take the
 * team over the limit. An offside pick scores nothing, and its share of the limit doesn't count, so the next pick has the
 * same room the offside one had.
 */
export function offsidePicks(team: Player[], q: Ruled): boolean[] {
  if (filterOf(q)) return team.map((p) => !pickFits(p, q));
  let used = 0;
  return team.map((p) => {
    if (used + p[q.limited!] > q.limit!) return true;
    used += p[q.limited!];
    return false;
  });
}

/**
 * A Daily team's numbers: its `total` (every pick, onside or not), how much of the limit its onside picks `used` (with a
 * filter: how many picks don't fit), which picks are offside (`offsidePicks`) and whether any is, and its `score`: the
 * onside picks' total.
 */
export function teamResult(
  team: Player[],
  q: Ruled,
): { total: number; used: number; offsidePicks: boolean[]; offside: boolean; score: number } {
  const off = offsidePicks(team, q);
  const onside = team.filter((_, i) => !off[i]);
  return {
    total: team.reduce((n, p) => n + statOf(p, q), 0),
    used: filterOf(q) ? off.filter(Boolean).length : onside.reduce((n, p) => n + p[q.limited!], 0),
    offsidePicks: off,
    offside: off.some(Boolean),
    score: onside.reduce((n, p) => n + statOf(p, q), 0),
  };
}

/** With friends: a pick's points out of 100, against the best answer (see answerPoints). An offside pick scores 0. */
export const pickPoints = (p: Player, q: Question) => (pickOffside(p, q) ? 0 : answerPoints(statOf(p, q), q.bestScore));

/** Whether a single pick is offside: over the limit on its own, or not fitting the filter. */
export const pickOffside = (p: Player, q: Rule) => (filterOf(q) ? !pickFits(p, q) : p[q.limited!] > q.limit!);

/** The players to search for a round: names only (their numbers stay hidden until picked), and only those it can judge. */
export function roundOptions(q: Ruled) {
  searchable ??= searchList(PLAYERS);
  return searchable.filter((o) => knows(getPlayer(o.id)!, q));
}
let searchable: PickOption[] | undefined;
