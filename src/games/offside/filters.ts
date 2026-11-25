// Offside's filters: a round can ask for one kind of player ("Spanish players only", "Born in the 1990s") instead of
// setting a limit. The list is filters.json and the nations nations.json (both by hand); each player's traits come from
// their Wikipedia article (scripts/offside/build.mjs). Anyone can be picked in a filter round, but a pick that doesn't
// fit scores nothing: that's offside.
import FILTERS_JSON from "./filters.json";
import NATIONS_JSON from "./nations.json";

/**
 * What a player is (see `traits` in scripts/offside/build.mjs): n nations (codes from nations.json), p main position
 * (letters: G goalkeeper, D defender, M midfielder, F forward; a winger is MF), b birth year, h height in cm, s first and
 * last Premier League seasons (2004 for 2004–05), d the decades they played here (a bit each, from the 1990s), w and e
 * the years they won the World Cup and the Euros, wf and ws the years they played in a World Cup final and semi-final
 * (started or came on). A missing n, p, b or h means the article doesn't say.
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
}

export type Trait = "nation" | "position" | "born" | "height" | "played" | "worldCup" | "euros" | "worldCupFinal" | "worldCupSemi";

/** A filter: a nation or position (`is`), or a range (`from` up to but not including `to`): years, or inches for height. */
export interface Filter {
  id: string;
  trait: Trait;
  is?: string;
  from?: number;
  to?: number;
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

/** Whether the article says enough to tell: a player who isn't known sits out the filter's rounds. */
export function knowsTrait(t: Traits, f: Filter): boolean {
  if (f.trait === "nation") return !!t.n?.length;
  if (f.trait === "position") return !!t.p;
  if (f.trait === "born") return t.b != null;
  if (f.trait === "height") return t.h != null;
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
  }
}

/** The filter's icon, before its label: the nation's flag, or one for the kind of filter. */
export function filterIcon(f: Filter): string {
  if (f.trait === "nation") return nation(f.is!).flag ?? "🏳️";
  if (f.trait === "position") return POSITIONS[f.is!].icon;
  return { born: "🎂", height: "📏", played: "📅", worldCup: "🏆", euros: "🏆", worldCupFinal: "🏟️", worldCupSemi: "🏟️" }[f.trait];
}

/** The heading over the column showing each pick's trait. */
export function filterHeading(f: Filter): string {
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
    case "played": {
      if (!t.s) return "?";
      const [first, last] = t.s;
      const end = last + 1;
      return `${first}–${Math.floor(first / 100) === Math.floor(end / 100) ? String(end).slice(2) : end}`;
    }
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
  }
}
