// Wildcard's animals (data/animals.json, built by scripts/wildcard/build.mjs) and reading a typed guess. The list is
// big (several MB), so the browser fetches it only when a round needs it (loadAnimals); the Worker never uses it.
// What counts is in .claude/mockups/wildcard/matching-rules.md: any name for the animal (Wikipedia redirects,
// Wikidata's English names, the Latin name), plurals, and small typos in names people type.
import { categoryIndex, getCategory } from "./categories";
import { TIERS, tierOf, type TierIndex } from "./settings";

/** The file as built. Names are already normalized (see normalizeName). */
export interface AnimalsFile {
  built: string;
  month: string;
  animals: [
    qid: number,
    title: string,
    views: number,
    names: string[],
    latin: string[],
    categories: number[],
    /** A subspecies or breed that also counts as this animal (by index), which is read at least as much. */
    countsAs?: number | null,
  ][];
  /** Animals whose title doesn't count as a name (it's another animal's too, or not a name people type). */
  notTitled: number[];
  /** What a card says for an animal whose title is a Latin name people don't use (index → name): Coccinellidae → Ladybug. */
  shown?: Record<string, string>;
  /** Words for more than one animal (buffalo) → the others' indexes, tried in order where the first doesn't fit. */
  also?: Record<string, number[]>;
  /** Names that never count, though they're close to an animal's (puppy, kitty). */
  blocked: string[];
}

export interface Animal {
  index: number;
  /** Its Wikidata number (140 for Q140, the lion). */
  id: number;
  /** As shown: its English Wikipedia title ("Lion", "Crane" from "Crane (bird)"), or its English name for a Latin title. */
  name: string;
  views: number;
}

export type Guess =
  /** It counts: the animal (as shown) and its points. */
  | { result: "counted"; animal: Animal; tier: TierIndex; points: number }
  /** A real animal that isn't in the category. */
  | { result: "no-fit"; animal: Animal }
  /** A group too wide to answer anything ("Mammal", "Bird"). */
  | { result: "too-broad"; animal: Animal }
  /** Not an animal we know (or a name that never counts). */
  | { result: "unknown" }
  /** A typo as close to two animals: try again. */
  | { result: "unsure" };

export interface Animals {
  built: string;
  all: Animal[];
  byId: Map<number, Animal>;
  /** The animal a typed name means, or null. */
  find: (typed: string) => Animal | null;
  /** A guess in a category. */
  judge: (typed: string, categoryId: string) => Guess;
  /** Whether an animal (by id) counts in a category, and as which animal. */
  answerFor: (animal: Animal, categoryId: string) => Animal | null;
  /** The best-known animals in a category, most read first. */
  topIn: (categoryId: string, count: number) => Animal[];
}

/** " The Bald-Eagle!" → "bald eagle". As the build does it (normalize in scripts/wildcard/animals.mjs). */
export function normalizeName(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/['’.]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/^(the|a|an) /, "");
}

/** "Crane (bird)" → "Crane" */
export const displayName = (title: string) => title.replace(/\s*\(.*\)$/, "");

const IRREGULAR: Record<string, string> = {
  mice: "mouse",
  geese: "goose",
  wolves: "wolf",
  oxen: "ox",
  lice: "louse",
  octopi: "octopus",
  calves: "calf",
  teeth: "tooth",
};
const ENDINGS: [string, string][] = [
  ["ies", "y"],
  ["ves", "f"],
  ["ches", "ch"],
  ["shes", "sh"],
  ["xes", "x"],
  ["ses", "s"],
  ["oes", "o"],
  ["s", ""],
];
/** What a plural could be the plural of: "wolves" → wolf, "foxes" → fox, "eagles" → eagle. */
function singulars(name: string): string[] {
  const words = name.split(" ");
  const last = words.pop()!;
  const outs = IRREGULAR[last] ? [IRREGULAR[last]] : [];
  for (const [end, to] of ENDINGS) if (last.endsWith(end) && last.length > 3) outs.push(last.slice(0, -end.length) + to);
  return outs.map((x) => [...words, x].join(" "));
}

/** Typos allowed in a name this long: none under 5 letters, 1 under 9, 2 from there. */
const allowedTypos = (length: number) => (length < 5 ? 0 : length < 9 ? 1 : 2);

/** Edits between a and b (a swap of neighbouring letters is one), or max + 1 once it's more than max. */
function distance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let before: number[] = [];
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    let best = i;
    for (let j = 1; j <= b.length; j++) {
      let d = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d = Math.min(d, before[j - 2] + 1);
      row[j] = d;
      best = Math.min(best, d);
    }
    if (best > max) return max + 1;
    before = prev;
    prev = row;
  }
  return prev[b.length];
}

/** A typo's two closest animals at the same distance: the most read wins only if it's read this many times more. */
const TYPO_LEAD = 10;

export function parseAnimals(file: AnimalsFile): Animals {
  const rows = file.animals;
  const shown = file.shown ?? {};
  const also = file.also ?? {};
  const all: Animal[] = rows.map(([id, title, views], index) => ({ index, id, name: shown[index] ?? displayName(title), views }));
  const notTitled = new Set(file.notTitled);
  const blocked = new Set(file.blocked);

  // Every name → its animal. Names were made unique by the build; a title counts too, unless it's in notTitled.
  const exact = new Map<string, number>();
  const latin = new Map<string, number>();
  rows.forEach(([, title, , names, latinNames], i) => {
    const own = normalizeName(displayName(title));
    if (!notTitled.has(i) && !exact.has(own)) exact.set(own, i);
    for (const n of names) if (!exact.has(n)) exact.set(n, i);
    for (const n of latinNames) if (!latin.has(n)) latin.set(n, i);
  });
  // For typos: names of 5+ letters by length (Latin names never take typos).
  const byLength = new Map<number, [string, number][]>();
  for (const [name, i] of exact) {
    if (name.length < 5) continue;
    let bucket = byLength.get(name.length);
    if (!bucket) byLength.set(name.length, (bucket = []));
    bucket.push([name, i]);
  }

  const findIndex = (typed: string): number | "unsure" | null => {
    const key = normalizeName(typed);
    if (!key) return null;
    const hit = exact.get(key) ?? latin.get(key);
    if (hit !== undefined) return hit;
    const plurals = singulars(key);
    for (const s of plurals) {
      const i = exact.get(s);
      if (i !== undefined) return i;
    }
    if (blocked.has(key) || plurals.some((s) => blocked.has(s))) return null;
    const max = allowedTypos(key.length);
    if (!max) return null;
    let best = max + 1;
    let hits = new Set<number>();
    for (let len = key.length - max; len <= key.length + max; len++)
      for (const [name, i] of byLength.get(len) ?? []) {
        const limit = Math.min(max, allowedTypos(name.length));
        const d = distance(key, name, limit);
        if (d > limit) continue;
        if (d < best) {
          best = d;
          hits = new Set([i]);
        } else if (d === best) hits.add(i);
      }
    if (hits.size <= 1) return hits.size ? [...hits][0] : null;
    const ranked = [...hits].sort((a, b) => all[b].views - all[a].views);
    return all[ranked[0]].views >= TYPO_LEAD * all[ranked[1]].views ? ranked[0] : "unsure";
  };

  const parentOf = (i: number): number | null => rows[i][6] ?? null;
  const inCategory = (i: number, c: number) => rows[i][5].includes(c);

  const answerFor = (animal: Animal, categoryId: string): Animal | null => {
    const c = categoryIndex(categoryId);
    if (c < 0) return null;
    // A subspecies counts as its species (Bengal tiger is a Tiger, with its points), unless only it fits (a breed in
    // a breed list, where breeds are the answers).
    const parent = parentOf(animal.index);
    if (parent != null && inCategory(parent, c)) return all[parent];
    return inCategory(animal.index, c) ? animal : null;
  };

  const judge = (typed: string, categoryId: string): Guess => {
    const i = findIndex(typed);
    if (i === null) return { result: "unknown" };
    if (i === "unsure") return { result: "unsure" };
    let animal = all[i];
    let answer = answerFor(animal, categoryId);
    // A word for more than one animal (buffalo): the first of the others that fits. It scores as the word's own
    // animal would at most, so a vague "robin" isn't worth a rare robin's points.
    let views = answer?.views ?? 0;
    const key = normalizeName(typed);
    for (const j of also[key] ?? singulars(key).flatMap((s) => also[s] ?? [])) {
      if (answer) break;
      const other = answerFor(all[j], categoryId);
      if (other) {
        views = Math.max(other.views, animal.views);
        [animal, answer] = [all[j], other];
      }
    }
    if (!answer) {
      // Too broad: a group so wide the build keeps it out of every category (Mammal, Bird, Animal).
      const tooBroad = !rows[i][5].length && parentOf(i) == null;
      return { result: tooBroad ? "too-broad" : "no-fit", animal };
    }
    const tier = tierOf(views, getCategory(categoryId)?.tiers);
    return { result: "counted", animal: answer, tier, points: TIERS[tier].points };
  };

  let mostRead: Animal[] | null = null;
  // Latin group names (Felidae, Hominini) count when typed but aren't what anyone would list as top answers.
  const latinGroup = /(idae|inae|ini|iformes|oidea)$/;
  const topIn = (categoryId: string, count: number): Animal[] => {
    const c = categoryIndex(categoryId);
    const out: Animal[] = [];
    mostRead ??= [...all].sort((x, y) => y.views - x.views);
    for (const a of mostRead) {
      if (out.length >= count) break;
      if (inCategory(a.index, c) && !latinGroup.test(a.name)) out.push(a);
    }
    return out;
  };

  const find = (typed: string) => {
    const i = findIndex(typed);
    return typeof i === "number" ? all[i] : null;
  };

  return { built: file.built, all, byId: new Map(all.map((a) => [a.id, a])), find, judge, answerFor, topIn };
}

let loading: Promise<Animals> | null = null;

/** Fetch and index the list (once per page load; later calls share it). */
export function loadAnimals(): Promise<Animals> {
  loading ??= import("./data/animals.json?url")
    .then(({ default: url }) => fetch(url))
    .then((res) => {
      if (!res.ok) throw new Error(`Couldn't load the animals (${res.status})`);
      return res.json() as Promise<AnimalsFile>;
    })
    .then(parseAnimals)
    .catch((err) => {
      loading = null; // Try again next time.
      throw err;
    });
  return loading;
}
