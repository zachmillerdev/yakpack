// Betcha's categories. Most have a complete list of answers, taken from Slice's lists (every country, every state…),
// so answers are checked as they're typed and everyone can see how many there are. Open ones ("Things that are
// yellow") have no list: anything typed goes, and the host judges it at the end.
// Shared by the browser and the room server: keep it free of browser-only code.
import type { PickOption } from "../ballpark/pickers";
import { LISTS } from "../slice/lists";
import { matchAnswer, normalizeText } from "../slice/match";

export interface Category {
  id: string;
  title: string;
  /** Every right answer. None: an open category, judged by the host. */
  answers?: PickOption[];
  /** The answers are people: a last name alone counts ("Lincoln"). */
  people?: boolean;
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

const OPEN: Category[] = [
  "Things that are yellow",
  "Pizza toppings",
  "Breakfast foods",
  "Ice cream flavors",
  "Board games",
  "Things in a kitchen",
  "Animals that live in the ocean",
  "Things with wheels",
  "Sports played with a ball",
  "Dog breeds",
  "Fruits",
  "Things you'd take to the beach",
  "Disney movies",
  "Things that are cold",
  "Words that rhyme with “cat”",
  "Cartoon characters",
].map((title) => ({ id: `open-${normalizeText(title).replace(/ /g, "-")}`, title }));

export const CATEGORIES: Category[] = [...LISTED, ...OPEN];

const BY_ID = new Map(CATEGORIES.map((c) => [c.id, c]));
export const getCategory = (id: string): Category | undefined => BY_ID.get(id);

/** How many answers a category has, or null for an open one. */
export const totalOf = (c: Category): number | null => c.answers?.length ?? null;

/** What a typed answer is: one on the list (and which), one already named, or one that isn't on it. */
export type Checked = { kind: "found"; id: string; label: string } | { kind: "repeat"; label: string } | { kind: "miss" };

/**
 * Check an answer against a category. `named`: what's been named so far (answer ids for a listed category, the
 * answers themselves for an open one). An open category takes anything that isn't a repeat.
 */
export function checkAnswer(c: Category, text: string, named: string[]): Checked {
  const typed = text.trim().slice(0, 60);
  if (!c.answers) {
    const label = typed.replace(/\s+/g, " ");
    if (!normalizeText(label)) return { kind: "miss" };
    if (named.some((n) => normalizeText(n) === normalizeText(label))) return { kind: "repeat", label };
    return { kind: "found", id: label, label };
  }
  const at = matchAnswer(
    typed,
    c.answers.map((a) => ({ label: a.name, aliases: a.aliases })),
    !!c.people,
  );
  if (at == null) return { kind: "miss" };
  const answer = c.answers[at];
  return named.includes(answer.id) ? { kind: "repeat", label: answer.name } : { kind: "found", id: answer.id, label: answer.name };
}
