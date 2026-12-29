// Wildcard's animals (data/animals.json, built by scripts/wildcard/build.mjs) and reading a typed guess. The list is
// big (several MB), so the browser fetches it only when a round needs it (loadAnimals); the Worker never uses it.
// What counts is in docs/wildcard-matching.md: any name for the animal (Wikipedia redirects,
// Wikidata's English names, the Latin name), plurals, and small typos in names people type.
import { inPieces } from "../../lib/inPieces";
import { categoryIndex, getCategory } from "./categories";
import { nameTest, type NameTest } from "./nameRules";
import { SUITS, TIERS, fameOfViews, tierOf, type Suit, type TierIndex } from "./settings";
import { allowedTypos, distance, sameStarts, singulars } from "./typos";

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
  /** How well known each of the most-read animals is (see TIERS), in the same order; the rest go by their views. */
  fame: number[];
  /** Animals whose title doesn't count as a name (it's another animal's too, or not a name people type). */
  notTitled: number[];
  /** What a card says for an animal whose title is a Latin name people don't use (index → name): Coccinellidae → Ladybug. */
  shown?: Record<string, string>;
  /** Words for more than one animal (buffalo) → the others' indexes, tried in order where the first doesn't fit. */
  also?: Record<string, number[]>;
  /** Pets and farm animals: in every place round, always Common there, and never a place's top answer. */
  everywhere?: number[];
  /** One-word names of famous animals, for the name categories (see nameRules). */
  words?: string[];
  /** Names that never count, though they're close to an animal's (puppy, kitty). */
  blocked: string[];
}

export interface Animal {
  index: number;
  /** Its Wikidata number (140 for Q140, the lion). */
  id: number;
  /** As shown: its English Wikipedia title ("Lion", "Crane" from "Crane (bird)"), or its English name for a Latin title. */
  name: string;
  /** Its Wikipedia article's views a day, for telling which animal a typo means. */
  views: number;
  /** How well known it is, for its points (see TIERS). */
  fame: number;
  /** Its card's suit: its group (paw, feather…). */
  suit: Suit;
}

/** Each suit's groups as category indexes, in SUITS' order. */
let suitIndexes: { suit: Suit; groups: number[] }[] | null = null;

/** An animal's suit, from its categories (indexes): the first suit with a group it's in. */
export function suitOf(categories: readonly number[]): Suit {
  suitIndexes ??= SUITS.map((s) => ({ suit: s.suit, groups: s.groups.map(categoryIndex) }));
  return suitIndexes.find((s) => s.groups.some((g) => categories.includes(g)))?.suit ?? "star";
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
  /** The best-known animals in a category, best known first. */
  topIn: (categoryId: string, count: number) => Animal[];
  /** Every answer people would list in a category (as topIn, all of them), by tier, A to Z in each. */
  answersIn: (categoryId: string) => Animal[][];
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

/** Whether a name is another spelling of a card's name (Titanboa, Titanoboa): 2 edits or fewer apart. */
const isSpelling = (name: string, card: string) => distance(name, normalizeName(card), 2) <= 2;

/** A typo's two closest animals at the same distance: the most read wins only if it's read this many times more. */
const TYPO_LEAD = 10;

/** How many animals or names to index between chances to stop. */
const STEP = 200;

/** Index the list all at once (the page does it in pieces: loadAnimals). */
export function parseAnimals(file: AnimalsFile): Animals {
  const work = indexAnimals(file);
  for (;;) {
    const step = work.next();
    if (step.done) return step.value;
  }
}

/** Indexes the list, stopping often: at once, it froze a slow phone for a second. */
function* indexAnimals(file: AnimalsFile): Generator<void, Animals> {
  const rows = file.animals;
  const shown = file.shown ?? {};
  const also = file.also ?? {};
  const all: Animal[] = [];
  const byId = new Map<number, Animal>();
  for (const [index, [id, title, views, , , categories]] of rows.entries()) {
    const animal = {
      index,
      id,
      name: shown[index] ?? displayName(title),
      views,
      fame: file.fame[index] ?? fameOfViews(views),
      suit: suitOf(categories),
    };
    all.push(animal);
    byId.set(id, animal);
    if (index % STEP === 0) yield;
  }
  const notTitled = new Set(file.notTitled);
  const words = new Set(file.words ?? []);
  const blocked = new Set(file.blocked);
  const everywhere = new Set(file.everywhere ?? []);
  const isPlace = (categoryId: string) => getCategory(categoryId)?.kind === "place";

  // Every name → its animal. Names were made unique by the build; a title counts too, unless it's in notTitled.
  const exact = new Map<string, number>();
  const latin = new Map<string, number>();
  for (const [i, [, title, , names, latinNames]] of rows.entries()) {
    const own = normalizeName(displayName(title));
    if (!notTitled.has(i) && !exact.has(own)) exact.set(own, i);
    for (const n of names) if (!exact.has(n)) exact.set(n, i);
    for (const n of latinNames) if (!latin.has(n)) latin.set(n, i);
    if (i % STEP === 0) yield;
  }
  // For typos: names of 5+ letters by length (Latin names never take typos).
  const byLength = new Map<number, [string, number][]>();
  let done = 0;
  for (const [name, i] of exact) {
    if (done++ % STEP === 0) yield;
    if (name.length < 5) continue;
    let bucket = byLength.get(name.length);
    if (!bucket) byLength.set(name.length, (bucket = []));
    bucket.push([name, i]);
  }

  /** The animal a typed name means, and the name it matched (itself, its singular, or the name it's a typo of). */
  const findMatch = (typed: string): { i: number; name: string; latin?: boolean } | "unsure" | null => {
    const key = normalizeName(typed);
    if (!key) return null;
    const hit = exact.get(key);
    // A plural that's a name of its own ("wolves") is still judged by its singular in the name categories.
    if (hit !== undefined) return { i: hit, name: singulars(key).find((x) => exact.get(x) === hit) ?? key };
    const latinHit = latin.get(key);
    if (latinHit !== undefined) return { i: latinHit, name: key, latin: true };
    const plurals = singulars(key);
    for (const s of plurals) {
      const i = exact.get(s);
      if (i !== undefined) return { i, name: s };
    }
    if (blocked.has(key) || plurals.some((s) => blocked.has(s))) return null;
    const max = allowedTypos(key.length);
    if (!max) return null;
    let best = max + 1;
    let hits = new Set<number>();
    const nameOf = new Map<number, string>();
    for (let len = key.length - max; len <= key.length + max; len++)
      for (const [name, i] of byLength.get(len) ?? []) {
        if (!sameStarts(key, name)) continue;
        const limit = Math.min(max, allowedTypos(name.length));
        const d = distance(key, name, limit);
        if (d > limit) continue;
        if (d < best) {
          best = d;
          hits = new Set([i]);
          nameOf.clear();
        } else if (d === best) hits.add(i);
        if (d === best && !nameOf.has(i)) nameOf.set(i, name);
      }
    if (!hits.size) return null;
    const ranked = [...hits].sort((a, b) => all[b].views - all[a].views);
    if (ranked.length > 1 && all[ranked[0]].views < TYPO_LEAD * all[ranked[1]].views) return "unsure";
    return { i: ranked[0], name: nameOf.get(ranked[0]) ?? key };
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

  /**
   * A Latin card (Cormocephalus rubriceps) by the English name typed for it, for saying it doesn't fit: as typed (so
   * "New Zealand" keeps its capitals), or the name it's a typo of.
   */
  const inEnglish = (animal: Animal, match: { i: number; name: string; latin?: boolean }, typed: string): Animal => {
    if (animal.index !== match.i || match.latin || !rows[match.i][4].includes(normalizeName(animal.name))) return animal;
    if (isSpelling(match.name, animal.name)) return animal;
    const name = normalizeName(typed) === match.name ? typed.trim().replace(/\s+/g, " ") : match.name;
    return { ...animal, name: name[0].toUpperCase() + name.slice(1) };
  };

  const judge = (typed: string, categoryId: string): Guess => {
    const match = findMatch(typed);
    if (match === null) return { result: "unknown" };
    if (match === "unsure") return { result: "unsure" };
    const i = match.i;
    let animal = all[i];
    let answer = answerFor(animal, categoryId);
    // A word for more than one animal (buffalo): the first of the others that fits. It scores as the word's own
    // animal would at most, so a vague "robin" isn't worth a rare robin's points, unless it's the other's own name
    // (Abyssinian, the horse breed, scores as the horse, not the cat).
    let fame = answer?.fame ?? 0;
    const key = normalizeName(typed);
    for (const j of also[key] ?? singulars(key).flatMap((s) => also[s] ?? [])) {
      if (answer) break;
      const other = answerFor(all[j], categoryId);
      if (other) {
        fame = normalizeName(other.name) === key ? other.fame : Math.max(other.fame, animal.fame);
        [animal, answer] = [all[j], other];
      }
    }
    if (!answer) {
      // Too broad: a group so wide the build keeps it out of every category (Mammal, Bird, Animal), or the category's
      // own group ("Snake" for Snake).
      const tooBroad = (!rows[i][5].length && parentOf(i) == null) || !!getCategory(categoryId)?.own?.includes(i);
      return { result: tooBroad ? "too-broad" : "no-fit", animal: inEnglish(animal, match, typed) };
    }
    // A name category holds the name typed to its rule ("panda" isn't a Size word answer, though Giant panda is), and
    // a Latin name is no name here. When the card's own name doesn't fit ("grey wolf" for Wolf), the card shows the
    // name typed.
    const test = nameTest(categoryId);
    if (test) {
      if (match.latin || rows[match.i][4].includes(match.name) || !test(match.name, words))
        return { result: "no-fit", animal: inEnglish(animal, match, typed) };
      if (!test(normalizeName(answer.name), words)) answer = { ...answer, name: match.name[0].toUpperCase() + match.name.slice(1) };
    } else if (
      // A Latin card typed by an English name (stonefish for Synanceia) shows the name typed, but not a misspelling
      // of its own (Titanboa for Titanoboa).
      answer.index === match.i &&
      !match.latin &&
      !rows[match.i][4].includes(match.name) &&
      rows[match.i][4].includes(normalizeName(answer.name)) &&
      !isSpelling(match.name, answer.name)
    )
      answer = { ...answer, name: match.name[0].toUpperCase() + match.name.slice(1) };
    const tier = isPlace(categoryId) && everywhere.has(answer.index) ? 0 : tierOf(fame, getCategory(categoryId)?.tiers);
    return { result: "counted", animal: answer, tier, points: TIERS[tier].points };
  };

  // A card that's a Latin name (Homo erectus) isn't a name category's answer, though another of its names may be.
  const cardFits = (a: Animal, test: NameTest) => {
    const card = normalizeName(a.name);
    return test(card, words) && !rows[a.index][4].includes(card);
  };

  let bestKnown: Animal[] | null = null;
  // Latin group names (Felidae, Hominini) count when typed but aren't what anyone would list as top answers.
  const latinGroup = /(idae|inae|ini|iformes|oidea)$/;
  // Cards that are another card under its Latin name (Homo sapiens is Human), and group words no one would list.
  let latinNames: Set<string> | undefined;
  const notTop = new Set(["Passerine"]);
  /** A category's answers people would list, best known first: `count` of them, or all. Pets in a place only if `pets`. */
  const listIn = (categoryId: string, count: number, pets: boolean): Animal[] => {
    const c = categoryIndex(categoryId);
    // Latin cards (Panthera, Coregonus albula) aren't what anyone would list, except fossils, which go by them.
    const latinOk = getCategory(categoryId)?.kind === "prehistoric" || /^dino-|^prehistoric-/.test(categoryId);
    const seen = new Set<string>();
    // In a name category by another of its names (Wolf as "grey wolf"): not what its card says, so not a top answer.
    const test = nameTest(categoryId);
    const place = isPlace(categoryId);
    const out: Animal[] = [];
    bestKnown ??= [...all].sort((x, y) => y.fame - x.fame || y.views - x.views);
    for (const a of bestKnown) {
      if (out.length >= count) break;
      if (!inCategory(a.index, c) || latinGroup.test(a.name) || seen.has(a.name)) continue;
      if (notTop.has(a.name) || (place && !pets && everywhere.has(a.index))) continue;
      latinNames ??= new Set(rows.flatMap((r) => r[4]));
      if (!latinOk && latinNames.has(normalizeName(a.name))) continue;
      if (test && !cardFits(a, test)) continue;
      seen.add(a.name);
      out.push(a);
    }
    return out;
  };

  const topIn = (categoryId: string, count: number) => listIn(categoryId, count, false);

  // Each listed name scores as typed, in its tier: a name that counts as another animal (Bengal tiger is Tiger) or
  // doesn't count isn't listed.
  const answersIn = (categoryId: string): Animal[][] => {
    const tiers: Animal[][] = TIERS.map(() => []);
    for (const a of listIn(categoryId, Infinity, true)) {
      const g = judge(a.name, categoryId);
      if (g.result === "counted" && g.animal.id === a.id) tiers[g.tier].push(a);
    }
    for (const t of tiers) t.sort((x, y) => x.name.localeCompare(y.name));
    return tiers;
  };

  const find = (typed: string) => {
    const match = findMatch(typed);
    return match && match !== "unsure" ? all[match.i] : null;
  };

  return { built: file.built, all, byId, find, judge, answerFor, topIn, answersIn };
}

let loading: Promise<Animals> | null = null;

/** Fetch and index the list, without holding up the page (once per page load; later calls share it). */
export function loadAnimals(): Promise<Animals> {
  loading ??= import("./data/animals.json?url")
    .then(({ default: url }) => fetch(url))
    .then((res) => {
      if (!res.ok) throw new Error(`Couldn't load the animals (${res.status})`);
      return res.json() as Promise<AnimalsFile>;
    })
    .then((file) => inPieces(indexAnimals(file)))
    .catch((err) => {
      loading = null; // Try again next time.
      throw err;
    });
  return loading;
}
