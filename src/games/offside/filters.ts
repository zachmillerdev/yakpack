// Offside's filters: a round can ask for one kind of player ("Spanish players only", "Played for Real Madrid or Inter")
// instead of setting a limit. The list is filters.json and the nations nations.json (both by hand); each player's traits
// come from Transfermarkt (scripts/offside/build.mjs). Anyone can be picked in a filter round, but a pick that doesn't fit
// scores nothing: that's offside.
//
// Some filters count only some seasons instead ("2014–15 only", "Real Madrid only", "La Liga only", "Before turning 21",
// "Title-winning seasons only"): a pick scores what they did in those seasons, and one who didn't play in them is offside.
import CLUBS_JSON from "./data/clubs.json";
import FILTERS_JSON from "./filters.json";
import NATIONS_JSON from "./nations.json";
import { FIRST_SEASON } from "./settings";

/**
 * What a player is (see scripts/offside/build.mjs): n nation (a code from nations.json), p main position (letters: G
 * goalkeeper, D defender, M midfielder, F forward; a winger is MF), b birth year, bd the day they were born (1024 for 24
 * October), h height in cm, y their big-five league seasons, five numbers each: the season − FIRST_SEASON, the club (its
 * place in data/clubs.json), games, goals and assists; m the listed managers they played under and w the listed stars
 * they played with (each with the clubs, as places in data/clubs.json), and k the shirt numbers they wore in league games
 * (the line-ups start in 2013–14). A missing n, p, b, h or k means Transfermarkt doesn't say.
 */
export interface Traits {
  n?: string;
  p?: string;
  b?: number;
  bd?: number;
  h?: number;
  y?: number[];
  m?: Record<string, number[]>;
  w?: Record<string, number[]>;
  k?: number[];
}

export type Trait =
  | "nation"
  | "position"
  | "born"
  | "height"
  | "league"
  | "notLeague"
  | "club"
  | "window"
  | "age"
  | "titleSeasons"
  | "teammate"
  | "manager"
  | "number";

/**
 * A filter: a nation, position or league (`is`), clubs played for (`clubs`: any of them), or a range (`from` up to but not
 * including `to`): years, inches for height, the seasons a window counts (by the year they started, at one `club`, in one
 * `league` or anywhere) or the ages it counts (on 1 August). A teammate filter names its star's `player` id, a manager
 * filter its manager (`is`, as Transfermarkt names them), both with the `name` a rule shows; a number filter its number.
 * A `retired` filter gets no new rounds but still shows in past games: teammate filters for stars who played outside the
 * data (Messi in the US, Ronaldo in Saudi Arabia), where "played with" would miss teammates players know.
 */
export interface Filter {
  id: string;
  trait: Trait;
  is?: string;
  from?: number;
  to?: number;
  club?: string;
  league?: string;
  clubs?: string[];
  player?: string;
  name?: string;
  retired?: boolean;
}

export const FILTERS = FILTERS_JSON as Filter[];
const BY_ID = new Map(FILTERS.map((f) => [f.id, f]));
export const getFilter = (id: string) => BY_ID.get(id);

interface Nation {
  code: string;
  name: string;
  adjective: string;
  flag: string | null;
}
const NATIONS = new Map((NATIONS_JSON as Nation[]).map((n) => [n.code, n]));
const nation = (code: string) => NATIONS.get(code)!;

/** The big five leagues, by Transfermarkt's code: as a sentence says them, and their flags. */
export const LEAGUES: Record<string, { name: string; inSentence: string; flag: string }> = {
  GB1: { name: "Premier League", inSentence: "the Premier League", flag: "🏴󠁧󠁢󠁥󠁮󠁧󠁿" },
  ES1: { name: "La Liga", inSentence: "La Liga", flag: "🇪🇸" },
  IT1: { name: "Serie A", inSentence: "Serie A", flag: "🇮🇹" },
  L1: { name: "Bundesliga", inSentence: "the Bundesliga", flag: "🇩🇪" },
  FR1: { name: "Ligue 1", inSentence: "Ligue 1", flag: "🇫🇷" },
};

const inches = (cm: number) => Math.round(cm / 2.54);
/** 68 → 5′8″ */
const feet = (i: number) => `${Math.floor(i / 12)}′${i % 12}″`;
const between = (v: number, f: Filter) => v >= (f.from ?? -Infinity) && v < (f.to ?? Infinity);

/**
 * The clubs a player's seasons point at, each club's league (null outside the big five), and each league season's
 * champions (by the year it started) as places in that list.
 */
const {
  clubs: CLUBS,
  leagues: CLUB_LEAGUES,
  champions: CHAMPIONS,
} = CLUBS_JSON as { clubs: string[]; leagues: (string | null)[]; champions: Record<string, Record<string, number>> };
const CLUB_INDEX = new Map(CLUBS.map((c, i) => [c, i]));
/** The league a club plays in (null outside the big five). */
export const leagueOf = (club: string) => CLUB_LEAGUES[CLUB_INDEX.get(club) ?? -1] ?? null;

/** A season of a player's: the year it started (2014 for 2014–15), the club, games, goals and assists. */
export interface SeasonRow {
  season: number;
  club: string;
  apps: number;
  goals: number;
  assists: number;
}

/** A player's big-five league seasons, one row per season and club. */
export function seasonRows(t: Traits): SeasonRow[] {
  const y = t.y ?? [];
  const rows: SeasonRow[] = [];
  for (let i = 0; i + 4 < y.length; i += 5)
    rows.push({ season: FIRST_SEASON + y[i], club: CLUBS[y[i + 1]], apps: y[i + 2], goals: y[i + 3], assists: y[i + 4] });
  return rows;
}

/** The leagues a player played in. */
const leaguesOf = (t: Traits) => new Set(seasonRows(t).map((r) => leagueOf(r.club)));

/** "2014–15", "1999–2000": a season by the year it started. */
export const seasonName = (y: number) => `${y}–${y === 1999 ? 2000 : String(y + 1).slice(2)}`;

/** "2014–19": from the start of the first season to the end of the last. */
function span(first: number, last: number) {
  const end = last + 1;
  return `${first}–${Math.floor(first / 100) === Math.floor(end / 100) ? String(end).slice(2) : end}`;
}

/** How old a player was when a season started (1 August), from their birth year and day (1 January if unknown). */
const ageAt = (t: Traits, season: number) => season - t.b! - ((t.bd ?? 101) > 801 ? 1 : 0);

/** Whether a filter counts one season only ("2014–15 only"). */
export const isSingleSeason = (f: Filter) => f.trait === "window" && (f.to ?? 0) - (f.from ?? 0) === 1;

/** Whether a filter counts only some seasons (see windowRows). */
export const isWindow = (f: Filter) => f.trait === "window" || f.trait === "age" || f.trait === "titleSeasons";

/**
 * A player's seasons that a window counts, or all of them for any other filter. Keep in step with `windowRows` in
 * scripts/offside/build.mjs.
 */
export function windowRows(t: Traits, f: Filter): SeasonRow[] {
  const rows = seasonRows(t);
  switch (f.trait) {
    case "window":
      return rows.filter((r) => between(r.season, f) && (!f.club || r.club === f.club) && (!f.league || leagueOf(r.club) === f.league));
    case "age":
      return t.b == null ? [] : rows.filter((r) => between(ageAt(t, r.season), f));
    case "titleSeasons":
      return rows.filter((r) => {
        const champion = CHAMPIONS[leagueOf(r.club) ?? ""]?.[r.season];
        return champion != null && CLUBS[champion] === r.club;
      });
    default:
      return rows;
  }
}

/** What a player did in a window's seasons: games (for a round counting appearances), goals or assists. */
export const windowValue = (t: Traits, f: Filter, most: string) =>
  windowRows(t, f).reduce((n, r) => n + (most === "games" ? r.apps : most === "assists" ? r.assists : r.goals), 0);

/** Clubs as a column or a rule shows them: "Man Utd", "PSG". */
const CLUB_SHORT: Record<string, string> = {
  "Manchester United": "Man Utd",
  "Manchester City": "Man City",
  "Tottenham Hotspur": "Spurs",
  "Wolverhampton Wanderers": "Wolves",
  "Brighton & Hove Albion": "Brighton",
  "West Bromwich Albion": "West Brom",
  "Queens Park Rangers": "QPR",
  "Nottingham Forest": "Forest",
  "Sheffield United": "Sheff Utd",
  "Crystal Palace": "Palace",
  "Paris Saint-Germain": "PSG",
  "Borussia Dortmund": "Dortmund",
  "Borussia Mönchengladbach": "Gladbach",
  "Bayer Leverkusen": "Leverkusen",
  "Atlético Madrid": "Atlético",
  "Deportivo La Coruña": "Deportivo",
  "Eintracht Frankfurt": "Frankfurt",
  "Eintracht Braunschweig": "Braunschweig",
  "Fortuna Düsseldorf": "Düsseldorf",
  "Arminia Bielefeld": "Bielefeld",
  "Hertha Berlin": "Hertha",
  "Athletic Bilbao": "Athletic",
};
export const clubShort = (club: string) => CLUB_SHORT[club] ?? club.replace(/ (?:United|City|Town|Athletic|Rovers|Wanderers|County)$/, "");

/** Whether we know enough to tell: a player who isn't known sits out the filter's rounds. */
export function knowsTrait(t: Traits, f: Filter): boolean {
  if (f.trait === "nation") return t.n != null;
  if (f.trait === "position") return t.p != null;
  if (f.trait === "born") return t.b != null;
  if (f.trait === "height") return t.h != null;
  if (f.trait === "age") return t.b != null && !!t.y?.length;
  if (f.trait === "number") return t.k != null;
  return true;
}

/** Whether a player fits. Keep in step with `fits` in scripts/offside/build.mjs (data.test.ts checks the best answers). */
export function fits(t: Traits, f: Filter): boolean {
  switch (f.trait) {
    case "nation":
      return t.n === f.is;
    case "position":
      return !!t.p?.includes(f.is!);
    case "born":
      return t.b != null && between(t.b, f);
    case "height":
      return t.h != null && between(inches(t.h), f);
    case "league":
      return leaguesOf(t).has(f.is!);
    case "notLeague":
      return !leaguesOf(t).has(f.is!);
    case "club":
      return playedFor(t, f).length > 0;
    // Played in the window's seasons (what they did in them is what scores).
    case "window":
    case "age":
    case "titleSeasons":
      return windowRows(t, f).some((r) => r.apps > 0);
    case "teammate":
    case "manager":
      return together(t, f).length > 0;
    case "number":
      return !!t.k?.includes(Number(f.is));
  }
}

/** The clubs a player shared with a teammate filter's star, or played for under a manager filter's manager. */
const together = (t: Traits, f: Filter): string[] =>
  ((f.trait === "teammate" ? t.w?.[f.player!] : t.m?.[f.is!]) ?? []).map((i) => CLUBS[i]);

/** Which of a "Played for" filter's clubs a player played for. */
function playedFor(t: Traits, f: Filter): string[] {
  const theirs = new Set(seasonRows(t).map((r) => r.club));
  return (f.clubs ?? []).filter((c) => theirs.has(c));
}

const POSITIONS: Record<string, { many: string; icon: string }> = {
  G: { many: "Goalkeepers", icon: "🧤" },
  D: { many: "Defenders", icon: "🛡️" },
  M: { many: "Midfielders", icon: "🎯" },
  F: { many: "Forwards", icon: "⚽" },
};

/** The filter as a round shows it: "Spanish players only", "Played for Real Madrid or Inter", "Under 5′8″". */
export function filterLabel(f: Filter): string {
  switch (f.trait) {
    case "nation":
      return `${nation(f.is!).adjective} players only`;
    case "position":
      return `${POSITIONS[f.is!].many} only`;
    case "born":
      if (f.from == null) return `Born before ${f.to}`;
      if (f.to == null) return f.from % 10 === 0 ? `Born in the ${f.from}s` : `Born in ${f.from} or later`;
      return f.from % 10 === 0 && f.to - f.from === 10 ? `Born in the ${f.from}s` : `Born ${span(f.from, f.to - 2)}`;
    case "height":
      return f.from == null ? `Under ${feet(f.to!)}` : `${feet(f.from)} or taller`;
    case "league":
      return `Played in ${LEAGUES[f.is!].inSentence}`;
    case "notLeague":
      return `Never played in ${LEAGUES[f.is!].inSentence}`;
    case "club":
      return `Played for ${f.clubs!.map(clubShort).join(" or ")}`;
    case "window": {
      if (f.club) return `${clubShort(f.club)} only`;
      if (f.league) return `${LEAGUES[f.league].name} only`;
      return isSingleSeason(f) ? `${seasonName(f.from!)} only` : `${seasonName(f.from!)} to ${seasonName(f.to! - 1)}`;
    }
    case "age":
      return f.to != null ? `Before turning ${f.to}` : `After turning ${f.from}`;
    case "titleSeasons":
      return "Title-winning seasons only";
    case "teammate":
      return `Club teammate of ${f.name}`;
    case "manager":
      return `Played under ${f.name}`;
    case "number":
      return `Wore the number ${f.is}`;
  }
}

/** A table cell (`ruleCell`) as it reads without the table's heading: "No" says what never happened ("never played for
 * Chelsea"), and "—" goes, since the 0 beside it says enough. */
export function filterSaid(f: Filter, cell: string): string {
  if (cell === "—") return "";
  if (cell !== "No") return cell;
  return f.trait === "teammate" ? `never played with ${f.name}` : `never ${filterLabel(f).replace(/^P/, "p")}`;
}

/** The filter's icon, before its label: the nation's or league's flag, or one for the kind of filter. */
export function filterIcon(f: Filter): string {
  if (f.trait === "nation") return nation(f.is!).flag ?? "🏳️";
  if (f.trait === "position") return POSITIONS[f.is!].icon;
  if (f.trait === "league") return LEAGUES[f.is!].flag;
  if (f.trait === "age") return f.to != null ? "🐣" : "🧓";
  if (f.trait === "window" && f.league) return LEAGUES[f.league].flag;
  if (f.trait === "window" && f.club) return "👕";
  if (f.trait === "number") return ({ "7": "7️⃣", "9": "9️⃣", "10": "🔟" } as Record<string, string>)[f.is!] ?? "👕";
  return { born: "🎂", height: "📏", notLeague: "🚫", club: "👕", window: "📅", titleSeasons: "🏆", teammate: "🤝", manager: "📋" }[
    f.trait
  ];
}

/** The heading over the column showing each pick's trait. */
export function filterHeading(f: Filter): string {
  if (isSingleSeason(f)) return "Club";
  return {
    nation: "Nation",
    position: "Position",
    born: "Born",
    height: "Height",
    league: "Leagues",
    notLeague: "Leagues",
    club: "Played for",
    window: "Seasons",
    age: "Seasons",
    titleSeasons: "Titles",
    teammate: "Together at",
    manager: "Under him at",
    number: "Numbers",
  }[f.trait];
}

/** A pick's trait, in its column: 🇪🇸, "DEF", "1994", "5′7″", 🇪🇸🇮🇹, "Inter", "2014–19". */
export function traitText(t: Traits, f: Filter): string {
  switch (f.trait) {
    case "nation":
      return t.n ? (nation(t.n).flag ?? t.n) : "?";
    case "position":
      return t.p === "MF" ? "Winger" : ({ G: "GK", D: "DEF", M: "MID", F: "FWD" }[t.p?.[0] ?? ""] ?? "?");
    case "born":
      return t.b != null ? String(t.b) : "?";
    case "height":
      return t.h != null ? feet(inches(t.h)) : "?";
    case "league":
    case "notLeague": {
      const theirs = leaguesOf(t);
      return Object.keys(LEAGUES)
        .filter((l) => theirs.has(l))
        .map((l) => LEAGUES[l].flag)
        .join("");
    }
    case "club": {
      const clubs = playedFor(t, f);
      return clubs.length ? clubs.map(clubShort).join(" / ") : "No";
    }
    // A single season: the club (or clubs) they played for. Several: the seasons they played in. Title seasons: how many.
    case "window":
    case "age":
    case "titleSeasons": {
      const rows = windowRows(t, f).filter((r) => r.apps > 0);
      if (f.trait === "titleSeasons") return String(new Set(rows.map((r) => r.season)).size);
      if (!rows.length) return "—";
      if (isSingleSeason(f)) return rows.map((r) => clubShort(r.club)).join(" / ");
      return span(rows[0].season, rows.at(-1)!.season);
    }
    case "teammate":
    case "manager": {
      const clubs = together(t, f);
      return clubs.length ? clubs.map(clubShort).join(" / ") : "No";
    }
    // The number asked for if they wore it, or the ones they did (a few at most).
    case "number": {
      if (!t.k) return "?";
      if (t.k.includes(Number(f.is))) return f.is!;
      return t.k.length > 3 ? `${t.k.slice(0, 3).join(" / ")}…` : t.k.join(" / ");
    }
  }
}
