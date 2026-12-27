// Betcha's categories. Most have a complete list of answers, taken from Slice's lists (every country, every state…),
// so answers are checked as they're typed and everyone can see how many there are. Open ones ("Things that are
// yellow") have no full list: anything typed goes, and a judge decides at the end. They do list some answers we know
// are right, which count by themselves, so the judge only decides the rest.
// Shared by the browser and the room server: keep it free of browser-only code.
import type { PickOption } from "../../lib/pick";
import { LISTS } from "../slice/lists";
import { matchAnswer, normalizeText } from "../slice/match";
import { OPEN_KNOWN } from "./open";

export interface Category {
  id: string;
  title: string;
  /** Every right answer. None: an open category, judged by the host. */
  answers?: PickOption[];
  /** The answers are people: a last name alone counts ("Lincoln"). */
  people?: boolean;
  /** An open category: some answers we know are right (not all of them). */
  known?: PickOption[];
}

const startsWith = (options: PickOption[], letter: string) => options.filter((o) => o.name.startsWith(letter));
const countries = LISTS.country.options;
const states = LISTS.state.options.filter((s) => s.id !== "DC");

const COUNTRY_LETTERS = ["A", "B", "C", "G", "M", "N", "S", "T"];

const LISTED: Category[] = [
  ...COUNTRY_LETTERS.map((l) => ({
    id: `countries-${l.toLowerCase()}`,
    title: `Countries starting with ${l}`,
    answers: startsWith(countries, l),
  })),
  { id: "countries-stan", title: "Countries ending in “stan”", answers: countries.filter((c) => c.name.endsWith("stan")) },
  { id: "states-m", title: "US states starting with M", answers: startsWith(states, "M") },
  { id: "states-n", title: "US states starting with N", answers: startsWith(states, "N") },
  { id: "states-two-words", title: "US states with two-word names", answers: states.filter((s) => s.name.includes(" ")) },
  { id: "state-capitals", title: "US state capitals", answers: LISTS.statecapital.options },
  { id: "nfl-teams", title: "NFL teams", answers: LISTS.nflteam.options },
  { id: "nba-teams", title: "NBA teams", answers: LISTS.nbateam.options },
  { id: "mlb-teams", title: "MLB teams", answers: LISTS.mlbteam.options },
  { id: "presidents", title: "US presidents", answers: LISTS.president.options, people: true },
  { id: "elements", title: "Chemical elements", answers: LISTS.element.options },
  {
    id: "elements-one-letter",
    title: "Elements with a one-letter symbol",
    answers: LISTS.element.options.filter((e) => e.id.length === 1),
  },
];

/** "Name|another name" → a known answer. */
const known = (line: string): PickOption => {
  const [name, ...aliases] = line.split("|");
  return { id: normalizeText(name), name, aliases };
};

const OPEN: Category[] = Object.entries(OPEN_KNOWN).map(([title, lines]) => {
  const seen = new Set<string>();
  const list = lines.map(known).filter((k) => !seen.has(k.id) && !!seen.add(k.id));
  return { id: `open-${normalizeText(title).replace(/ /g, "-")}`, title, known: list };
});

export const CATEGORIES: Category[] = [...LISTED, ...OPEN];

const BY_ID = new Map(CATEGORIES.map((c) => [c.id, c]));
export const getCategory = (id: string): Category | undefined => BY_ID.get(id);

/** How many answers a category has, or null for an open one. */
export const totalOf = (c: Category): number | null => c.answers?.length ?? null;

/**
 * What a typed answer is: one on the list (and which), one already named, one that could be several on it ("Bush"), or
 * one that isn't on it. In an open category, `known` says it's one we know is right.
 */
export type Checked =
  { kind: "found"; id: string; label: string; known?: boolean } | { kind: "repeat"; label: string } | { kind: "vague" } | { kind: "miss" };

const forms = (options: PickOption[]) => options.map((a) => ({ label: a.name, aliases: a.aliases }));

/** "Mushrooms" → its singular and plural forms too, so either way counts. */
const plurals = (words: string) => [words, `${words}s`, `${words}es`, words.replace(/s$/, ""), words.replace(/es$/, "")];

/**
 * An open category's known answer that the text means, if any: as written, in any capitals, singular or plural, or by
 * another name. No typos: in an open category a near miss is often a different real thing ("Speakers" aren't
 * "Sneakers"), and a misspelled answer only costs the judge a tap.
 */
function knownAnswer(c: Category, text: string): PickOption | null {
  const known = c.known ?? [];
  const typed = new Set(plurals(normalizeText(text)));
  const exact = known.find((a) => [a.name, ...a.aliases].some((n) => typed.has(normalizeText(n))));
  if (exact) return exact;
  const at = matchAnswer(text, forms(known), false, false);
  return at == null ? null : known[at];
}

/** Whether every word of the text is in the names of two answers or more: "George Bush", or "New York" for a team. */
function isVague(answers: PickOption[], text: string): boolean {
  const typed = normalizeText(text);
  const inName = (a: PickOption) => typed.split(" ").every((w) => normalizeText(a.name).split(" ").includes(w));
  return typed.length >= 4 && answers.filter(inName).length > 1;
}

/**
 * Check an answer against a category. `named`: the ids of what's been named so far. An open category takes anything
 * that isn't a repeat: a known answer by its id, anything else by its words.
 */
export function checkAnswer(c: Category, text: string, named: string[]): Checked {
  const typed = text.trim().slice(0, 60);
  if (!c.answers) {
    const label = typed.replace(/\s+/g, " ");
    if (!normalizeText(label)) return { kind: "miss" };
    const hit = knownAnswer(c, label);
    const id = hit?.id ?? normalizeText(label);
    if (named.includes(id)) return { kind: "repeat", label: hit?.name ?? label };
    return hit ? { kind: "found", id, label, known: true } : { kind: "found", id, label };
  }
  const at = matchAnswer(typed, forms(c.answers), !!c.people);
  if (at == null) return { kind: isVague(c.answers, typed) ? "vague" : "miss" };
  const answer = c.answers[at];
  return named.includes(answer.id) ? { kind: "repeat", label: answer.name } : { kind: "found", id: answer.id, label: answer.name };
}
