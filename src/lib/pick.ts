// Finding something on a list by what's typed (a country, a president, a footballer): the exact one, and the ones to
// suggest. The box itself is ui/OptionPicker.tsx. Shared by the browser and the room servers: keep it free of browser-only
// code.

export interface PickOption {
  id: string;
  name: string;
  aliases: string[];
  /** Another option's name is the same but for its accents: this one is only found by its name exactly as written. */
  ambiguous?: boolean;
}

/** A list to pick from, and the words around the box. */
export interface PickList {
  label: string;
  placeholder: string;
  /** What to say when the text doesn't match anything on the list. */
  noMatch: string;
  options: PickOption[];
  /** Sort equally good suggestions alphabetically (good for countries; not for presidents, which are in order). */
  alphabetical?: boolean;
  /** A long list of people, best known first (Offside's players): see suggestPeople. */
  people?: boolean;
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
