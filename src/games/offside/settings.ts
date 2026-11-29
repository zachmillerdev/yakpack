// Offside's rules, shared by the browser and the server: get the biggest number you can of one stat (goals, appearances)
// without going over a limit on another (titles, caps, clubs), or breaking a filter. A pick that does is offside: it
// scores nothing.

/** Its name in the database (games.game_type, daily.game) and its address (/offside). */
export const GAME = "offside";

/** Players in a Daily team. */
export const TEAM_SIZE = 5;

/** With friends: up to this many players in a room, how many questions a game, and the seconds to answer each (0: no limit). */
export const MAX_PLAYERS = 8;
export const QUESTION_COUNTS = [3, 5, 10] as const;
export const ANSWER_SECONDS = [30, 45, 60, 0] as const;

/** Days before a Daily question can come back (there are fewer questions than Slice's categories). */
export const REPEAT_WINDOW = 14;
/** Days before a Daily's kind of round (goals, Europe, transfer fees…) can come back. */
export const KIND_REPEAT_WINDOW = 7;
/**
 * Days before a Daily's prompt (what it asks for the most of: "Most Premier League appearances") can come back, though
 * the rule is different and so is the kind of round (appearances, "Everton only", "2015–16 to 2019–20").
 */
export const PROMPT_REPEAT_WINDOW = 7;

/** The stats, in the order data/players.json stores them (see scripts/offside/build.mjs). */
export const STAT_KEYS = [
  "goals",
  "games",
  "titles",
  "clubs",
  "seasons",
  "europe",
  "europeGoals",
  "careerGoals",
  "caps",
  "intlGoals",
  "clTitles",
  "faCups",
  "leagueCups",
  "goldenBoots",
  "pfa",
  "careerApps",
  "titlesAbroad",
  "potm",
  "toty",
  "tenGoalSeasons",
  "bestSeason",
  "assists",
  "yellows",
  "fees",
  "peakValue",
] as const;
export type Stat = (typeof STAT_KEYS)[number];

/**
 * How each stat is shown: a short label ("PL goals", "career goals": headings capitalise the first letter), one and many ("1 international cap", "3 Premier League titles"), and what a round asks for the most of ("Most
 * Premier League goals"). Goals, appearances, titles, clubs and seasons are Premier League only, and so are the Player of the
 * Month awards and PFA Team of the Year picks, seasons with 10 or more goals and the most goals in one season; the rest are a whole career's (European games, career games and goals in all
 * competitions, international caps, cups, league titles in other countries and awards).
 */
export const STATS: Record<Stat, { short: string; shortOne?: string; one: string; many: string; most: string; from?: number }> = {
  goals: { short: "PL goals", one: "Premier League goal", many: "Premier League goals", most: "Premier League goals" },
  games: { short: "PL apps", one: "Premier League appearance", many: "Premier League appearances", most: "Premier League appearances" },
  titles: { short: "PL titles", one: "Premier League title", many: "Premier League titles", most: "Premier League titles" },
  clubs: { short: "PL clubs", one: "Premier League club", many: "Premier League clubs", most: "Premier League clubs" },
  seasons: { short: "PL seasons", one: "Premier League season", many: "Premier League seasons", most: "Premier League seasons" },
  europe: {
    short: "European apps",
    one: "appearance in European competitions",
    many: "appearances in European competitions",
    most: "appearances in European competitions",
  },
  europeGoals: {
    short: "European goals",
    one: "goal in European competitions",
    many: "goals in European competitions",
    most: "goals in European competitions",
  },
  careerGoals: { short: "career goals", one: "career goal", many: "career goals", most: "career goals (all competitions)" },
  caps: { short: "intl caps", one: "international cap", many: "international caps", most: "international caps" },
  intlGoals: { short: "intl goals", one: "international goal", many: "international goals", most: "international goals" },
  clTitles: { short: "CL titles", one: "Champions League title", many: "Champions League titles", most: "Champions League titles" },
  faCups: { short: "FA Cups", one: "FA Cup", many: "FA Cups", most: "FA Cups" },
  leagueCups: { short: "League Cups", one: "League Cup", many: "League Cups", most: "League Cups" },
  goldenBoots: { short: "Golden Boots", one: "Golden Boot", many: "Golden Boots", most: "Golden Boots" },
  pfa: {
    short: "PFA POTYs",
    shortOne: "PFA POTY",
    one: "PFA Player of the Year award",
    many: "PFA Player of the Year awards",
    most: "PFA Player of the Year awards",
  },
  careerApps: {
    short: "career apps",
    one: "career appearance",
    many: "career appearances",
    most: "career appearances (all competitions)",
  },
  titlesAbroad: {
    short: "titles abroad",
    shortOne: "title abroad",
    one: "league title abroad",
    many: "league titles abroad",
    most: "league titles abroad",
  },
  potm: { short: "POTM awards", one: "Player of the Month award", many: "Player of the Month awards", most: "Player of the Month awards" },
  toty: { short: "TOTY picks", one: "Team of the Year pick", many: "Team of the Year picks", most: "PFA Team of the Year picks" },
  tenGoalSeasons: {
    short: "10+ seasons",
    shortOne: "10+ season",
    one: "season with 10+ Premier League goals",
    many: "seasons with 10+ Premier League goals",
    most: "seasons with 10+ Premier League goals",
  },
  bestSeason: {
    short: "PL goals",
    shortOne: "PL goal",
    one: "Premier League goal in one season",
    many: "Premier League goals in one season",
    most: "Premier League goals in one season",
  },
  // From transfermarkt-datasets, which has every Premier League game from 2012–13 (`from`) to 2025–26: only players who
  // started here from then are known, so their numbers are whole careers.
  assists: {
    short: "PL assists",
    one: "Premier League assist",
    many: "Premier League assists",
    most: "Premier League assists",
    from: 2012,
  },
  yellows: {
    short: "PL yellows",
    one: "Premier League yellow card",
    many: "Premier League yellow cards",
    most: "Premier League yellow cards",
    from: 2012,
  },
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

/** "184 PL goals", "1 PL club": a number with its short heading, where there's no room for headings. */
export function shortCount(n: number, stat: Stat) {
  const { short, shortOne = short.replace(/s$/, "") } = STATS[stat];
  return `${n.toLocaleString("en-US")} ${n === 1 ? shortOne : short}`;
}

/** "3 Premier League titles", "1 international cap" */
export const count = (n: number, stat: Stat) => `${n.toLocaleString("en-US")} ${n === 1 ? STATS[stat].one : STATS[stat].many}`;

/**
 * How good one pick was, for its square: against the best possible team's average pick. 🟩 at least 75% of it, 🟨 at
 * least 40%, 🟥 less.
 */
export function pickBand(value: number, bestAverage: number): "high" | "middle" | "low" {
  const share = bestAverage ? value / bestAverage : 1;
  return share >= 0.75 ? "high" : share >= 0.4 ? "middle" : "low";
}

/** With friends: an onside answer's points, out of 100: its number against the best possible answer's (which scores 100). */
export function answerPoints(value: number, best: number): number {
  if (best <= 0) return 0;
  return Math.min(100, Math.round((100 * value) / best));
}
