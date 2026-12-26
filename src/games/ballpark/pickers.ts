// Questions answered by picking something from a list (a country, a president) instead of typing a number.
// Each kind of pick turns the chosen item into a number, which is scored like a typed guess.
// Shared by the browser and the room server: keep it free of browser-only code.
import { COUNTRIES } from "./countries";
import { LANGUAGES } from "./languages";
import { PRESIDENTS, ordinal } from "./presidents";
import { formatValue } from "./scoring";

export type PickKind = "country" | "president" | "language";

export interface PickOption {
  id: string;
  name: string;
  aliases: string[];
  /** Another option's name is the same but for its accents: this one is only found by its name exactly as written. */
  ambiguous?: boolean;
}

interface Picker {
  /** Label above the text box. */
  label: string;
  placeholder: string;
  /** What to say when the text doesn't match anything on the list. */
  noMatch: string;
  options: PickOption[];
  /** The number a pick is scored as, given the question's answer. */
  value: (id: string, answer: number) => number | undefined;
  /** How a pick is shown after the reveal, like "Sweden (10.6 million)". */
  describe: (id: string) => string;
}

const countryById = new Map(COUNTRIES.map((c) => [c.code, c]));
const presidentById = new Map(PRESIDENTS.map((p) => [p.id, p]));
const languageById = new Map(LANGUAGES.map((l) => [l.id, l]));

/** A population to 3 significant figures: "10.6 million", "933,000". */
export function formatPopulation(n: number): string {
  const digits = Math.floor(Math.log10(n)) + 1;
  const unit = 10 ** Math.max(0, digits - 3);
  return formatValue(Math.round(n / unit) * unit, "count");
}

export const PICKERS: Record<PickKind, Picker> = {
  country: {
    label: "Your country",
    placeholder: "Start typing a country",
    noMatch: "Pick a country from the list.",
    options: COUNTRIES.map((c) => ({ id: c.code, name: c.name, aliases: c.aliases })),
    value: (id) => countryById.get(id)?.population,
    describe: (id) => {
      const c = countryById.get(id);
      return c ? `${c.name} (${formatPopulation(c.population)})` : id;
    },
  },
  president: {
    label: "Your president",
    placeholder: "Start typing a name",
    noMatch: "Pick a president from the list.",
    options: PRESIDENTS,
    // Cleveland and Trump count as whichever of their two numbers is closer.
    value: (id, answer) => {
      const p = presidentById.get(id);
      return p ? p.numbers.reduce((best, n) => (Math.abs(n - answer) < Math.abs(best - answer) ? n : best)) : undefined;
    },
    describe: (id) => {
      const p = presidentById.get(id);
      return p ? `${p.name} (${p.numbers.map(ordinal).join(" and ")})` : id;
    },
  },
  language: {
    label: "Your language",
    placeholder: "Start typing a language",
    noMatch: "Pick a language from the list.",
    options: LANGUAGES,
    value: (id) => {
      const l = languageById.get(id);
      return l && l.millions * 1e6;
    },
    describe: (id) => {
      const l = languageById.get(id);
      return l ? `${l.name} (${formatValue(l.millions * 1e6, "count")})` : id;
    },
  },
};

export function optionName(kind: PickKind, id: string): string | undefined {
  return PICKERS[kind].options.find((o) => o.id === id)?.name;
}

/** Letters that aren't a plain one with an accent, so taking accents off leaves them. */
const LETTERS: Record<string, string> = { ø: "o", ł: "l", ı: "i", đ: "d", ß: "ss", æ: "ae", œ: "oe" };

/** Lowercase, no accents or punctuation: "Côte d'Ivoire" → "cote d ivoire". */
function normalize(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[øłıđßæœ]/g, (c) => LETTERS[c]!)
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

type Indexed = { option: PickOption; name: string; aliases: string[] };
const indexes = new WeakMap<PickOption[], Indexed[]>();
function index(options: PickOption[]): Indexed[] {
  let idx = indexes.get(options);
  if (!idx) {
    idx = options.map((o) => ({ option: o, name: normalize(o.name), aliases: o.aliases.map(normalize) }));
    indexes.set(options, idx);
  }
  return idx;
}

/** The option exactly matching what was typed (its name or another of its names), if any. A leading "the" is
 * optional on both sides: "the netherlands" finds Netherlands, and "incredibles" finds The Incredibles. */
export function findIn(options: PickOption[], text: string): PickOption | undefined {
  const bare = (s: string) => s.replace(/^the /, "");
  const t = bare(normalize(text));
  if (!t) return undefined;
  const all = index(options);
  return (
    options.find((o) => o.name === text.trim()) ??
    (all.find((s) => bare(s.name) === t && !s.option.ambiguous) ?? all.find((s) => s.aliases.some((a) => bare(a) === t)))?.option
  );
}

/** Options to suggest as someone types, best matches first (ties in alphabetical order if `alphabetical`). */
export function suggestIn(options: PickOption[], text: string, limit = 6, alphabetical = false): PickOption[] {
  const t = normalize(text);
  if (!t) return [];
  const words = (s: string) => s.split(" ");
  const rank = (s: { name: string; aliases: string[] }) => {
    if (s.name.startsWith(t)) return 0;
    if (words(s.name).some((w) => w.startsWith(t))) return 1;
    // "abraham l", "van bur": the typed text starts partway through the name
    if (t.includes(" ") && s.name.includes(t)) return 1;
    if (s.aliases.some((a) => a.startsWith(t))) return 2;
    if (t.length >= 3 && s.aliases.some((a) => words(a).some((w) => w.startsWith(t)))) return 3;
    return -1;
  };
  return index(options)
    .map((s) => ({ s, r: rank(s) }))
    .filter((x) => x.r >= 0)
    .sort((a, b) => a.r - b.r || (alphabetical ? a.s.name.localeCompare(b.s.name) : 0))
    .slice(0, limit)
    .map((x) => x.s.option);
}

/**
 * As suggestIn, for a long list of people in order of fame. A last name is as good a match as a first ("messi": Lionel
 * Messi before Junior Messias), and a whole word beats the start of one ("silva": Bernardo Silva before Silvan Widmer).
 */
export function suggestPeople(options: PickOption[], text: string, limit = 6): PickOption[] {
  const t = normalize(text);
  if (!t) return [];
  const rank = (s: Indexed) => {
    if (s.name === t && !s.option.ambiguous) return 0;
    if (t.length > 1 && ` ${s.name} `.includes(` ${t} `)) return 1;
    if (` ${s.name}`.includes(` ${t}`)) return 2;
    if (t.length >= 3 && s.aliases.some((a) => ` ${a}`.includes(` ${t}`))) return 3;
    return -1;
  };
  return index(options)
    .map((s) => ({ s, r: rank(s) }))
    .filter((x) => x.r >= 0)
    .sort((a, b) => a.r - b.r)
    .slice(0, limit)
    .map((x) => x.s.option);
}

export const findOption = (kind: PickKind, text: string) => findIn(PICKERS[kind].options, text);
export const suggestOptions = (kind: PickKind, text: string, limit = 6) =>
  suggestIn(PICKERS[kind].options, text, limit, kind === "country");
