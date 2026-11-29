// Offside's filters: a round can ask for one kind of player ("Spanish players only", "Born in the 1990s") instead of
// setting a limit. The list is filters.json and the nations nations.json (both by hand); each player's traits come from
// their Wikipedia article (scripts/offside/build.mjs). Anyone can be picked in a filter round, but a pick that doesn't
// fit scores nothing: that's offside.
//
// Some filters count only some seasons instead ("2014–15 only", "Man Utd, 2004–05 to 2009–10", "Before turning 21",
// "Title-winning seasons only"): a pick scores what they did in those seasons, and one who didn't play in them is offside.
import CLUBS_JSON from "./data/clubs.json";
import FILTERS_JSON from "./filters.json";
import NATIONS_JSON from "./nations.json";

/**
 * What a player is (see `traits` in scripts/offside/build.mjs): n nations (codes from nations.json), p main position
 * (letters: G goalkeeper, D defender, M midfielder, F forward; a winger is MF), b birth year, h height in cm, s first and
 * last Premier League seasons (2004 for 2004–05), d the decades they played here (a bit each, from the 1990s), w and e
 * the years they won the World Cup and the Euros, wf and ws the years they played in a World Cup final and semi-final
 * (started or came on), bd the day they were born (1024 for 24 October), and y their Premier League seasons, four numbers
 * each: the season − 1992, the club (its place in data/clubs.json), games and goals. A missing n, p, b or h means the
 * article doesn't say.
 */
export interface Traits {
  n?: string[];
  p?: string;
  b?: number;
  h?: number;
  s?: [number, number];
  d?: number;
  w?: number[];
  e?: number[];
  wf?: number[];
  ws?: number[];
  bd?: number;
  y?: number[];
}

export type Trait =
  | "nation"
  | "position"
  | "born"
  | "height"
  | "played"
  | "worldCup"
  | "euros"
  | "worldCupFinal"
  | "worldCupSemi"
  | "window"
  | "age"
  | "titleSeasons";

/**
 * A filter: a nation or position (`is`), or a range (`from` up to but not including `to`): years, inches for height, the
 * seasons a window counts (by the year they started, at one `club` or any) or the ages it counts (on 1 August).
 */
export interface Filter {
  id: string;
  trait: Trait;
  is?: string;
  from?: number;
  to?: number;
  club?: string;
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

const inches = (cm: number) => Math.round(cm / 2.54);
/** 68 → 5′8″ */
const feet = (i: number) => `${Math.floor(i / 12)}′${i % 12}″`;
const between = (v: number, f: Filter) => v >= (f.from ?? -Infinity) && v < (f.to ?? Infinity);

/** The clubs a player's seasons point at, and each season's champions (by the year it started) as places in that list. */
const { clubs: CLUBS, champions: CHAMPIONS } = CLUBS_JSON as { clubs: string[]; champions: Record<string, number> };

/** A season of a player's: the year it started (2004 for 2004–05), the club, games and goals. */
export interface SeasonRow {
  season: number;
  club: string;
  apps: number;
  goals: number;
}

/** A player's Premier League seasons, one row per season and club. */
export function seasonRows(t: Traits): SeasonRow[] {
  const y = t.y ?? [];
  const rows: SeasonRow[] = [];
  for (let i = 0; i + 3 < y.length; i += 4) rows.push({ season: 1992 + y[i], club: CLUBS[y[i + 1]], apps: y[i + 2], goals: y[i + 3] });
  return rows;
}

/** "2004–05", "1999–2000": a season by the year it started. */
export const seasonName = (y: number) => `${y}–${y === 1999 ? 2000 : String(y + 1).slice(2)}`;

/** "2001–09": from the start of the first season to the end of the last. */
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
      return rows.filter((r) => between(r.season, f) && (!f.club || r.club === f.club));
    case "age":
      return t.b == null ? [] : rows.filter((r) => between(ageAt(t, r.season), f));
    case "titleSeasons":
      return rows.filter((r) => CHAMPIONS[r.season] != null && CLUBS[CHAMPIONS[r.season]] === r.club);
    default:
      return rows;
  }
}

/** What a player did in a window's seasons: games (for a round counting appearances) or goals. */
export const windowValue = (t: Traits, f: Filter, most: string) =>
  windowRows(t, f).reduce((n, r) => n + (most === "games" ? r.apps : r.goals), 0);

/** Clubs as a column shows them: "Man Utd", "Spurs". */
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
  "Sheffield Wednesday": "Sheff Wed",
  "Crystal Palace": "Palace",
};
export const clubShort = (club: string) => CLUB_SHORT[club] ?? club.replace(/ (?:United|City|Town|Athletic|Rovers|Wanderers|County)$/, "");

/** Whether the article says enough to tell: a player who isn't known sits out the filter's rounds. */
export function knowsTrait(t: Traits, f: Filter): boolean {
  if (f.trait === "nation") return !!t.n?.length;
  if (f.trait === "position") return !!t.p;
  if (f.trait === "born") return t.b != null;
  if (f.trait === "height") return t.h != null;
  if (f.trait === "age") return t.b != null && !!t.y?.length;
  if (isWindow(f)) return !!t.y?.length;
  return true;
}

/** Whether a player fits. Keep in step with `fits` in scripts/offside/build.mjs (data.test.ts checks the best answers). */
export function fits(t: Traits, f: Filter): boolean {
  switch (f.trait) {
    case "nation":
      return !!t.n?.includes(f.is!);
    case "position":
      return !!t.p?.includes(f.is!);
    case "born":
      return t.b != null && between(t.b, f);
    case "height":
      return t.h != null && between(inches(t.h), f);
    case "played":
      return [0, 1, 2, 3, 4].some((i) => (t.d ?? 0) & (1 << i) && between(1990 + 10 * i, f));
    case "worldCup":
      return !!t.w?.length;
    case "euros":
      return !!t.e?.length;
    case "worldCupFinal":
      return !!t.wf?.length;
    // Playing in the final counts as getting there, even for someone who missed the semi.
    case "worldCupSemi":
      return !!(t.ws?.length || t.wf?.length);
    // Played in the window's seasons (what they did in them is what scores).
    case "window":
    case "age":
    case "titleSeasons":
      return windowRows(t, f).some((r) => r.apps > 0);
  }
}

const POSITIONS: Record<string, { many: string; one: string; icon: string }> = {
  G: { many: "Goalkeepers", one: "a goalkeeper", icon: "🧤" },
  D: { many: "Defenders", one: "a defender", icon: "🛡️" },
  M: { many: "Midfielders", one: "a midfielder", icon: "🎯" },
  F: { many: "Forwards", one: "a forward", icon: "⚽" },
};

/** The filter as a round shows it: "Spanish players only", "Born in the 1990s", "Under 5′8″". */
export function filterLabel(f: Filter): string {
  switch (f.trait) {
    case "nation":
      return `${nation(f.is!).adjective} players only`;
    case "position":
      return `${POSITIONS[f.is!].many} only`;
    case "born":
      return f.from == null ? `Born before ${f.to}` : `Born in the ${f.from}s`;
    case "height":
      return f.from == null ? `Under ${feet(f.to!)}` : `${feet(f.from)} or taller`;
    case "played":
      return `Played in the ${f.from}s`;
    case "worldCup":
      return "World Cup winners";
    case "euros":
      return "Euros winners";
    case "worldCupFinal":
      return "Played in a World Cup final";
    case "worldCupSemi":
      return "Played in a World Cup semi";
    case "window": {
      if (f.from == null) return `${clubShort(f.club!)} only`;
      const seasons = isSingleSeason(f) ? `${seasonName(f.from!)} only` : `${seasonName(f.from!)} to ${seasonName(f.to! - 1)}`;
      return f.club ? `${clubShort(f.club)}, ${seasons.replace(/ only$/, "")}` : seasons;
    }
    case "age":
      return f.to != null ? `Before turning ${f.to}` : `After turning ${f.from}`;
    case "titleSeasons":
      return "Title-winning seasons only";
  }
}

/** The filter's icon, before its label: the nation's flag, or one for the kind of filter. */
export function filterIcon(f: Filter): string {
  if (f.trait === "nation") return nation(f.is!).flag ?? "🏳️";
  if (f.trait === "position") return POSITIONS[f.is!].icon;
  if (f.trait === "age") return f.to != null ? "🐣" : "🧓";
  if (f.trait === "window" && f.from == null) return "👕";
  return {
    born: "🎂",
    height: "📏",
    played: "📅",
    worldCup: "🏆",
    euros: "🏆",
    worldCupFinal: "🏟️",
    worldCupSemi: "🏟️",
    window: "📅",
    titleSeasons: "🏆",
  }[f.trait];
}

/** The heading over the column showing each pick's trait. */
export function filterHeading(f: Filter): string {
  if (isSingleSeason(f)) return "Club";
  return {
    nation: "Nation",
    position: "Position",
    born: "Born",
    height: "Height",
    played: "PL years",
    worldCup: "World Cup",
    euros: "Euros",
    worldCupFinal: "WC final",
    worldCupSemi: "WC semi",
    window: "Seasons",
    age: "Seasons",
    titleSeasons: "Titles",
  }[f.trait];
}

/** A pick's trait, in its column: 🇪🇸, "DEF", "1994", "5′7″", "2001–09", "2010". The flag that fits, if one does. */
export function traitText(t: Traits, f: Filter): string {
  switch (f.trait) {
    case "nation": {
      const codes = t.n ?? [];
      const code = codes.includes(f.is!) ? f.is! : codes[0];
      return code ? (nation(code).flag ?? code) : "?";
    }
    case "position":
      return t.p === "MF" ? "Winger" : ({ G: "GK", D: "DEF", M: "MID", F: "FWD" }[t.p?.[0] ?? ""] ?? "?");
    case "born":
      return t.b != null ? String(t.b) : "?";
    case "height":
      return t.h != null ? feet(inches(t.h)) : "?";
    case "played":
      return t.s ? span(t.s[0], t.s[1]) : "?";
    case "worldCup":
      return t.w?.length ? t.w.join(", ") : "No";
    case "euros":
      return t.e?.length ? t.e.join(", ") : "No";
    case "worldCupFinal":
      return t.wf?.length ? t.wf.join(", ") : "No";
    case "worldCupSemi": {
      const years = [...new Set([...(t.ws ?? []), ...(t.wf ?? [])])].sort();
      return years.length ? years.join(", ") : "No";
    }
    // A single season: the club (or clubs) they played for. Several: the seasons they played in. Title seasons: how many.
    case "window":
    case "age":
    case "titleSeasons": {
      const rows = windowRows(t, f).filter((r) => r.apps > 0);
      if (f.trait === "titleSeasons") return String(new Set(rows.map((r) => r.season)).size);
      if (!rows.length) return "—";
      if (isSingleSeason(f)) return rows.map((r) => (r.club ? clubShort(r.club) : "?")).join(" / ");
      return span(rows[0].season, rows.at(-1)!.season);
    }
  }
}
