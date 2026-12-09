// Wildcard's categories (data/categories.json, built with the animals by scripts/wildcard/build.mjs). Small enough
// for the Worker, which picks the Daily's rounds from it; which animals are in each is in data/animals.json, which
// only the browser loads.
import file from "./data/categories.json" with { type: "json" };

export type CategoryKind = "group" | "place" | "mammal" | "bird" | "status" | "name" | "letter" | "combo" | "prehistoric" | "breed";

export interface Category {
  id: string;
  title: string;
  kind: CategoryKind;
  /** Categories that overlap a lot share a group, so a day never has two of them. */
  group?: string;
  /** Breed lists' own tier cutoffs (see tierOf). */
  tiers?: number[];
  /** A place category's country (ISO code), or its two countries. */
  country?: string;
  countries?: string[];
  /** How many animals count, how many are read 5+ times a day, and 100+. */
  count: number;
  known: number;
  famous: number;
  /** No longer picked (kept so past games still show it). */
  retired?: boolean;
}

export const CATEGORIES = (file as { categories: Category[] }).categories;

const byId = new Map(CATEGORIES.map((c, i) => [c.id, { category: c, index: i }]));

export const getCategory = (id: string): Category | undefined => byId.get(id)?.category;
/** Its place in categories.json, which is how animals.json lists an animal's categories. */
export const categoryIndex = (id: string): number => byId.get(id)?.index ?? -1;

/** Shown under the title while it's played: what counts, when the title doesn't say. Never names an answer. */
const NOTES: Partial<Record<CategoryKind, string>> = {
  name: "Its usual English name.",
  letter: "Its usual English name.",
};
const NOTE_BY_ID: Record<string, string> = {
  "mammal-colour-name": "Its usual English name.",
  "bird-colour-name": "Its usual English name.",
  "mammal-person-name": "Its usual English name.",
  "size-name": "A word for size in its usual English name.",
  "habitat-name": "A kind of place it might live in its usual English name.",
  "dino-saurus": "Its usual name.",
  "dino-not-saurus": "Its usual name.",
  "extinct-mammal": "Since 1500.",
  extinct: "Since 1500.",
};
export const noteOf = (c: Category): string | undefined => NOTE_BY_ID[c.id] ?? NOTES[c.kind];

/**
 * The Daily hand's five places, in order: an animal group, a place, a trait or conservation status, a name rule, and a
 * wild one (prehistoric, breeds, mixes, and the small famous groups, which would be too easy as the group round).
 */
export const SLOTS = ["group", "place", "trait", "name", "wild"] as const;
const SMALL_GROUPS = new Set(["penguin", "bear", "crocodile", "seal"]);
export function slotOf(c: Category): number {
  if (c.kind === "group") return SMALL_GROUPS.has(c.id) ? 4 : 0;
  if (c.kind === "place") return 1;
  if (c.kind === "mammal" || c.kind === "bird" || c.kind === "status") return 2;
  if (c.kind === "name" || c.kind === "letter") return 3;
  return 4;
}

/**
 * A room's categories for a game of `count` rounds: the Daily's five slots in order, again and again (so a place round
 * is one in five, however long the game). Each is a category not asked in this room lately (`asked`, oldest first)
 * where one is left, never two from one overlap group in a game, and the first letters ("Starts with B") are one item
 * in their slot, a different letter each time. `random` is for tests.
 */
export function roomCategories(count: number, asked: readonly string[], random: () => number = Math.random): string[] {
  const live = CATEGORIES.filter((c) => !c.retired);
  const letters = live.filter((c) => c.kind === "letter").map((c) => c.id);
  const age = (id: string) => {
    const i = asked.lastIndexOf(id);
    return i < 0 ? -1 : i;
  };
  const picked: string[] = [];
  const groups = new Set<string>();
  const groupsOf = (id: string): string[] => [getCategory(id)?.group ?? []].flat();
  for (let round = 0; round < count; round++) {
    const slot = round % SLOTS.length;
    // The slot's items: its categories, with every letter as one ("letter").
    const items = live.filter((c) => slotOf(c) === slot && c.kind !== "letter").map((c) => c.id);
    if (slot === 3) items.push("letter");
    const ageOf = (id: string) => (id === "letter" ? Math.max(...letters.map(age)) : age(id));
    const usable = items.filter((id) => !picked.includes(id) && !(id === "letter" && picked.some((p) => letters.includes(p))));
    const free = usable.filter((id) => id === "letter" || !groupsOf(id).some((g) => groups.has(g)));
    const pool = free.length ? free : usable;
    // Never asked here first, then the one asked longest ago.
    const oldest = Math.min(...pool.map(ageOf));
    const choices = pool.filter((id) => ageOf(id) === oldest);
    let id = choices[Math.floor(random() * choices.length)];
    if (id === "letter") {
      const first = Math.min(...letters.map(age));
      const fresh = letters.filter((l) => age(l) === first);
      id = fresh[Math.floor(random() * fresh.length)];
    }
    picked.push(id);
    for (const g of groupsOf(id)) groups.add(g);
  }
  return picked;
}
