// Her name's women list (data/women.json, built by scripts/her-name/build.mjs) and finding a woman from a typed name.
// The list is big (several MB), so the browser fetches it only when the game opens (loadWomen); the Worker never uses
// it. Matching is lenient about capitals, accents, punctuation and small typos, but a lone surname never counts.
import { tierOf, type TierIndex } from "./settings";

/** The file as built: women best known first, and each category's members as gaps between their ranks. */
export interface WomenFile {
  built: string;
  women: [id: number, name: string, aliases: string[], born: number | null, died: number | null][];
  categories: Record<string, number[]>;
  /** For the categories with points of their own (scripts/her-name/grade.mjs): each member's tier, a digit apiece. */
  grades?: Record<string, string>;
}

export interface Woman {
  /** Her Wikidata number (36153 for Q36153). */
  id: number;
  /** Her place in the list, best known first: her fame rank. */
  rank: number;
  name: string;
  born: number | null;
  died: number | null;
  tier: TierIndex;
}

export interface Women {
  built: string;
  /** Best known first, so `all[rank]` is the woman at that rank. */
  all: Woman[];
  byId: Map<number, Woman>;
  /** Each category's women, by rank, best known first. */
  categories: Map<string, number[]>;
  /** What she's worth as an answer in a category: how easy she is to think of there, or else her fame. */
  tierIn: (category: string | undefined, woman: Woman) => TierIndex;
  /** The woman a typed name means, or null. */
  find: (typed: string) => Woman | null;
}

/** "Beyoncé  Knowles-Carter!" → "beyonce knowles carter". Numbers become roman numerals: "Elizabeth 2" → "elizabeth ii". */
export function normalizeName(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\(.*?\)/g, " ")
    .replace(/['’.]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\b(\d{1,2})(?:st|nd|rd|th)?\b/g, (whole, n: string) => roman(Number(n)) ?? whole);
}

/** 1 → "i", 2 → "ii", … 39 → "xxxix" (a queen's or pope's number); null for 0 or 40 and up. */
function roman(n: number): string | null {
  if (n < 1 || n > 39) return null;
  const ones = ["", "i", "ii", "iii", "iv", "v", "vi", "vii", "viii", "ix"];
  return "x".repeat(Math.floor(n / 10)) + ones[n % 10];
}

/** Titles people put in front of a name. Only dropped when the name with it isn't found ("Lady Gaga" stays). */
const TITLE = /^(queen|princess|empress|lady|dame|saint|st|duchess|countess|sister|mother|madame|mrs|miss|ms) (?=\S)/;

/** The roman numeral a name ends in ("elizabeth ii" → "ii"), or "" if none. */
function endingNumeral(name: string): string {
  const last = name.slice(name.lastIndexOf(" ") + 1);
  return /^x{0,3}(ix|iv|v?i{0,3})$/.test(last) ? last : "";
}

/** How many typos a name of this length can have: none for short names, 1 for medium, 2 for long. */
const allowedTypos = (length: number) => (length < 6 ? 0 : length < 12 ? 1 : 2);

/** Whether a and b are at most `max` edits apart (a swap of two neighbouring letters is one edit). */
function within(a: string, b: string, max: number): boolean {
  if (Math.abs(a.length - b.length) > max) return false;
  let before = Array.from({ length: b.length + 1 }, (_, j) => j);
  let prev = before;
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    let best = i;
    for (let j = 1; j <= b.length; j++) {
      let d = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d = Math.min(d, before[j - 2] + 1);
      row[j] = d;
      best = Math.min(best, d);
    }
    if (best > max) return false;
    before = prev;
    prev = row;
  }
  return prev[b.length] <= max;
}

/** Turn the file into the list, with its name index. */
export function parseWomen(file: WomenFile): Women {
  const all: Woman[] = file.women.map(([id, name, , born, died], rank) => ({ id, rank, name, born, died, tier: tierOf(rank) }));

  // Every name a woman goes by → the best-known woman with it. Her own name always counts. Other names count too, but
  // a one-word one ("Oprah") only if no other woman goes by it ("Victoria", "Queen" are too vague), never when it's just
  // her surname ("Curie"), and never when it's a better-known woman's first name ("Hillary" isn't Hillary Scott).
  const exact = new Map<string, number>();
  const byLength = new Map<number, [string, number][]>();
  const add = (key: string, rank: number) => {
    if (key.length < 2 || exact.has(key)) return;
    exact.set(key, rank);
    let bucket = byLength.get(key.length);
    if (!bucket) byLength.set(key.length, (bucket = []));
    bucket.push([key, rank]);
  };
  const names = file.women.map(([, name, aliases]) => {
    const main = normalizeName(name);
    const last = main.split(" ").at(-1);
    const others = aliases.map(normalizeName).filter((n) => n && n !== main && !(main.includes(" ") && n === last));
    return { main, others };
  });
  const oneWordOwners = new Map<string, number>();
  for (const { others } of names)
    for (const n of new Set(others)) if (!n.includes(" ")) oneWordOwners.set(n, (oneWordOwners.get(n) ?? 0) + 1);
  const bestWithFirstName = new Map<string, number>();
  names.forEach(({ main }, rank) => {
    const first = main.split(" ")[0];
    if (!bestWithFirstName.has(first)) bestWithFirstName.set(first, rank);
  });
  /** A one-word name that means her and nobody else. */
  const hersAlone = (n: string, rank: number) => oneWordOwners.get(n) === 1 && (bestWithFirstName.get(n) ?? rank) >= rank;
  // Real names first, so a woman's own name beats someone else's nickname.
  names.forEach(({ main }, rank) => add(main, rank));
  const ownNames = new Set(names.map(({ main }) => main));
  names.forEach(({ main, others }, rank) => {
    for (const n of others) if (n.includes(" ") || hersAlone(n, rank)) add(n, rank);
    // "Ruth Ginsburg" for "Ruth Bader Ginsburg": first and last word of a longer name.
    const words = main.split(" ");
    if (words.length > 2) add(`${words[0]} ${words[words.length - 1]}`, rank);
  });

  // A title in front ("Queen Elizabeth 2", "Saint Joan of Arc"): if the whole thing isn't a name, try it without.
  const find = (typed: string): Woman | null => {
    const key = normalizeName(typed);
    if (!key) return null;
    const found = findKey(key);
    if (found) return found;
    const title = key.match(TITLE);
    if (!title) return null;
    const rest = key.slice(title[0].length);
    // One word left: only a woman's own name ("Queen Cleopatra"), not a nickname ("Princess Leia" isn't anyone's).
    if (!rest.includes(" ") && !ownNames.has(rest)) return null;
    return findKey(rest);
  };

  const findKey = (key: string): Woman | null => {
    const hit = exact.get(key);
    if (hit !== undefined) return all[hit];
    // Typos: only for names of two or more words (a lone word must be exact), with the first letter right.
    if (!key.includes(" ")) return null;
    const max = allowedTypos(key.length);
    if (!max) return null;
    // A regnal number isn't a typo: "Elizabeth II" is never "Elizabeth I". Names ending in one must end in the same.
    const number = endingNumeral(key);
    let best: number | null = null;
    for (let len = key.length - max; len <= key.length + max; len++)
      for (const [k, rank] of byLength.get(len) ?? [])
        if (k[0] === key[0] && (best === null || rank < best) && k.includes(" ") && endingNumeral(k) === number && within(key, k, max))
          best = rank;
    return best === null ? null : all[best];
  };

  const categories = new Map<string, number[]>();
  for (const [id, gaps] of Object.entries(file.categories)) {
    let rank = 0;
    categories.set(
      id,
      gaps.map((g, i) => (rank = i ? rank + g : g)),
    );
  }
  /** Each graded category's tiers by fame rank, worked out the first time they're needed. */
  const graded = new Map<string, Map<number, TierIndex>>();
  const tierIn = (category: string | undefined, woman: Woman): TierIndex => {
    const grades = category && file.grades?.[category];
    if (!grades) return woman.tier;
    let tiers = graded.get(category);
    if (!tiers) graded.set(category, (tiers = new Map(categories.get(category)!.map((r, i) => [r, Number(grades[i]) as TierIndex]))));
    return tiers.get(woman.rank) ?? woman.tier;
  };
  return { built: file.built, all, byId: new Map(all.map((w) => [w.id, w])), categories, tierIn, find };
}

let loading: Promise<Women> | null = null;

/** Fetch and index the list (once per page load; later calls share it). */
export function loadWomen(): Promise<Women> {
  loading ??= import("./data/women.json?url")
    .then(({ default: url }) => fetch(url))
    .then((res) => {
      if (!res.ok) throw new Error(`Couldn't load the list (${res.status})`);
      return res.json() as Promise<WomenFile>;
    })
    .then(parseWomen)
    .catch((err) => {
      loading = null; // Try again next time.
      throw err;
    });
  return loading;
}
