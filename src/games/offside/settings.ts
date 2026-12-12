// Offside's rules, shared by the browser and the server: get the biggest number you can of one stat (goals, appearances)
// without going over a limit on another (titles, clubs, games), or breaking a filter. A pick that does is offside: it
// scores nothing.

/** Its name in the database (games.game_type, daily.game) and its address (/offside). */
export const GAME = "offside";

/** Players in a Daily team. */
export const TEAM_SIZE = 5;

/** With friends: up to this many players in a room, how many questions a game, and the seconds to answer each (0: no limit). */
export const MAX_PLAYERS = 8;
export const QUESTION_COUNTS = [3, 5, 10] as const;
export const ANSWER_SECONDS = [30, 45, 60, 0] as const;

/** Days before a Daily question can come back. */
export const REPEAT_WINDOW = 60;
/** Days before a Daily's kind of round (goals, Europe, transfer fees, a club…) can come back. */
export const KIND_REPEAT_WINDOW = 7;
/**
 * Days before a Daily's prompt (what it asks for the most of: "Most league appearances") can come back, though the rule is
 * different and so is the kind of round (appearances, "Real Madrid only", "2015–16 to 2019–20").
 */
export const PROMPT_REPEAT_WINDOW = 7;

/** What every stat covers: the big five leagues (and the Champions League), from 2012–13 to 2025–26. */
export const FIRST_SEASON = 2012;
export const LAST_SEASON = 2025;

/** The stats, in the order data/players.json stores them (see scripts/offside/build.mjs). */
export const STAT_KEYS = [
  "goals",
  "games",
  "assists",
  "titles",
  "clubs",
  "seasons",
  "clApps",
  "clGoals",
  "clTitles",
  "cleanSheets",
  "wins",
  "hatTricks",
  "tenGoalSeasons",
  "bestSeason",
  "yellows",
  "fees",
  "peakValue",
  "penalties",
  "headers",
] as const;
export type Stat = (typeof STAT_KEYS)[number];

/**
 * How each stat is shown: a short label for column headings ("goals", "CL apps": headings capitalise the first letter),
 * one and many ("1 league title", "3 Champions League goals"), and what a round asks for the most of ("Most league
 * goals"). "League" means the big five leagues together (England, Spain, Italy, Germany and France), from 2012–13 to
 * 2025–26; the Champions League stats are the same seasons.
 */
export const STATS: Record<Stat, { short: string; shortOne?: string; one: string; many: string; most: string }> = {
  goals: { short: "goals", one: "league goal", many: "league goals", most: "league goals" },
  games: { short: "apps", one: "league appearance", many: "league appearances", most: "league appearances" },
  assists: { short: "assists", one: "league assist", many: "league assists", most: "league assists" },
  titles: { short: "titles", one: "league title", many: "league titles", most: "league titles" },
  clubs: { short: "clubs", one: "club", many: "clubs", most: "clubs" },
  seasons: { short: "seasons", one: "season", many: "seasons", most: "seasons" },
  clApps: {
    short: "CL apps",
    one: "Champions League appearance",
    many: "Champions League appearances",
    most: "Champions League appearances",
  },
  clGoals: { short: "CL goals", one: "Champions League goal", many: "Champions League goals", most: "Champions League goals" },
  clTitles: { short: "CL titles", one: "Champions League title", many: "Champions League titles", most: "Champions League titles" },
  cleanSheets: {
    short: "clean sheets",
    one: "league clean sheet",
    many: "league clean sheets",
    // Only keepers get them, so the question says so (kept together when it wraps).
    most: "league clean sheets (keepers\u00a0only)",
  },
  wins: { short: "wins", one: "league win", many: "league wins", most: "league wins" },
  hatTricks: { short: "hat-tricks", one: "league hat-trick", many: "league hat-tricks", most: "league hat-tricks" },
  tenGoalSeasons: {
    short: "10+ seasons",
    shortOne: "10+ season",
    one: "season with 10+ league goals",
    many: "seasons with 10+ league goals",
    most: "seasons with 10+ league goals",
  },
  bestSeason: {
    short: "goals",
    shortOne: "goal",
    one: "league goal in one season",
    many: "league goals in one season",
    most: "league goals in one season",
  },
  yellows: { short: "yellows", one: "league yellow card", many: "league yellow cards", most: "league yellow cards" },
  penalties: { short: "pens", shortOne: "pen", one: "league penalty goal", many: "league penalty goals", most: "league penalty goals" },
  headers: { short: "headers", one: "league headed goal", many: "league headed goals", most: "league headed goals" },
  fees: {
    short: "€m fees",
    shortOne: "€m fees",
    one: "million euros in transfer fees",
    many: "million euros in transfer fees",
    most: "transfer fees (€m)",
  },
  peakValue: {
    short: "€m value",
    shortOne: "€m value",
    one: "million euros of market value",
    many: "million euros of market value",
    most: "market value at their peak (€m)",
  },
};

/** "184 goals", "1 club": a number with its short heading, where there's no room for headings. */
export function shortCount(n: number, stat: Stat) {
  const { short, shortOne = short.replace(/s$/, "") } = STATS[stat];
  return `${n.toLocaleString("en-US")} ${n === 1 ? shortOne : short}`;
}

/** "3 league titles", "1 Champions League goal" */
export const count = (n: number, stat: Stat) => `${n.toLocaleString("en-US")} ${n === 1 ? STATS[stat].one : STATS[stat].many}`;

/**
 * How good one pick was, for its square: against the best possible team's picks (`best`, their numbers). 🟩 if it's as
 * good as one of them, or at least 75% of their average, 🟨 at least 40%, 🟥 less. So one huge number in the best team
 * doesn't turn its other picks yellow.
 */
export function pickBand(value: number, best: number[]): "high" | "middle" | "low" {
  if (value > 0 && best.length && value >= Math.min(...best)) return "high";
  const average = best.reduce((n, v) => n + v, 0) / (best.length || 1);
  const share = average ? value / average : 1;
  return share >= 0.75 ? "high" : share >= 0.4 ? "middle" : "low";
}

/** With friends: an onside answer's points, out of 100: its number against the best possible answer's (which scores 100). */
export function answerPoints(value: number, best: number): number {
  if (best <= 0) return 0;
  return Math.min(100, Math.round((100 * value) / best));
}
