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
  /** Its own tier cutoffs, for breed lists and categories with too few easy answers (see tierOf). */
  tiers?: number[];
  /** A place category's country (ISO code), or its two countries. */
  country?: string;
  countries?: string[];
  /** How many animals count, how many are read 5+ times a day, and 100+. */
  count: number;
  known: number;
  famous: number;
  /** A group category's own groups (by animal index: Serpentes for Snake), which are too broad to answer it. */
  own?: number[];
  /** No longer picked (kept so past games still show it). */
  retired?: boolean;
}

export const CATEGORIES = (file as { categories: Category[] }).categories;

const byId = new Map(CATEGORIES.map((c, i) => [c.id, { category: c, index: i }]));

export const getCategory = (id: string): Category | undefined => byId.get(id)?.category;
/** Its place in categories.json, which is how animals.json lists an animal's categories. */
export const categoryIndex = (id: string): number => byId.get(id)?.index ?? -1;

// Prompts that aren't just "Name a" and the title.
const PROMPT_BY_ID: Record<string, string> = {
  "colour-name": "with a color in its name",
  "one-word-name": "with a one-word name",
  "long-name": "with 3 or more words in its name",
  "body-part-name": "with a body part in its name",
  "place-name": "with a place in its name",
  "short-name": "with a name of 4 letters or fewer",
  "size-name": "with a size word in its name",
  "habitat-name": "with a habitat in its name",
  "myth-name": "with a monster or myth in its name",
  "tool-name": "with a weapon or tool in its name",
  "royal-name": "with royalty in its name",
  "animal-in-name": "with another animal in its name",
};

/** What a round asks for: "Name a songbird", "Name an animal found in Kenya". Lists and results show the title. */
export function promptOf({ id, title, kind }: Category): string {
  if (PROMPT_BY_ID[id]) return `Name an animal ${PROMPT_BY_ID[id]}`;
  if (kind === "letter") return `Name an animal that ${title.replace("Starts", "starts")}`;
  if (title.endsWith(" in the name")) return `Name an animal with ${title.replace(/ in the name$/, " in its name")}`;
  if (/^(Found in|Named after) /.test(title)) return `Name an animal ${title[0].toLowerCase()}${title.slice(1)}`;
  const thing = title.startsWith("Arctic") ? title : title[0].toLowerCase() + title.slice(1);
  return `Name ${/^[aeio]/i.test(thing) ? "an" : "a"} ${thing}`;
}

/** Shown under the title while it's played: what counts, when the title doesn't say. Never names an answer. */
const NOTES: Partial<Record<CategoryKind, string>> = {};
const NOTE_BY_ID: Record<string, string> = {
  "size-name": "A word for size in its usual English name.",
  "habitat-name": "A kind of place it might live in its usual English name.",
  "dino-saurus": "Its usual name.",
  "dino-not-saurus": "Its usual name.",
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

// The colour words ("Red in the name"), which feel alike: a game has one at most, as if they were one category.
const COLOUR_NAMES = new Set([
  "colour-name",
  "red-name",
  "black-name",
  "white-name",
  "blue-name",
  "golden-name",
  "grey-name",
  "brown-name",
]);

/**
 * Categories that feel alike, which a room's game takes as one item, then one of them: the first letters ("Starts with
 * B"), the colour words, and four kinds of place ("Found in Kenya", a narrower kind like "Mammal found in Kenya",
 * "Endangered animal found in Kenya" and two-country pairs). Undefined for a category that's an item of its own.
 */
export function familyOf(c: Category): string | undefined {
  if (c.kind === "letter") return "letter";
  if (COLOUR_NAMES.has(c.id)) return "colour";
  if (c.kind !== "place") return undefined;
  if (c.countries) return "place-pair";
  if (c.id.startsWith("animal-of-")) return "place-animal";
  if (c.id.startsWith("endangered-of-")) return "place-endangered";
  return "place-kind";
}

/**
 * A room's categories for a game of `count` rounds: the Daily's five slots in order, again and again (so a place round
 * is one in five, however long the game). In each slot, an item (a category, or a family of alike ones: familyOf) not
 * used in a game the players have seen lately (`asked`, oldest first) where one is left, else the one used longest
 * ago; of a family, its category seen longest ago. Never two from one overlap group or family in a game. `random` is
 * for tests.
 */
export function roomCategories(count: number, asked: readonly string[], random: () => number = Math.random): string[] {
  const live = CATEGORIES.filter((c) => !c.retired);
  const age = (id: string) => asked.lastIndexOf(id);
  const families = new Map<string, string[]>();
  for (const c of live) {
    const f = familyOf(c);
    if (f) families.set(f, [...(families.get(f) ?? []), c.id]);
  }
  const membersOf = (item: string) => families.get(item) ?? [item];
  // A family was last used when any of its categories was.
  const ageOf = (item: string) => Math.max(...membersOf(item).map(age));
  const pick = <T>(xs: T[]) => xs[Math.floor(random() * xs.length)];
  const picked: string[] = [];
  const pickedItems = new Set<string>();
  const groups = new Set<string>();
  const groupsOf = (id: string): string[] => [getCategory(id)?.group ?? []].flat();
  const free = (id: string) => !picked.includes(id) && !groupsOf(id).some((g) => groups.has(g));
  for (let round = 0; round < count; round++) {
    const slot = round % SLOTS.length;
    const items = [...new Set(live.filter((c) => slotOf(c) === slot).map((c) => familyOf(c) ?? c.id))];
    const unused = items.filter((item) => !pickedItems.has(item));
    const usable = unused.length ? unused : items;
    const open = usable.filter((item) => membersOf(item).some(free));
    const pool = open.length ? open : usable;
    // Never seen first, then the one seen longest ago.
    const oldest = Math.min(...pool.map(ageOf));
    const item = pick(pool.filter((i) => ageOf(i) === oldest));
    const members = membersOf(item).filter(free);
    const candidates = members.length ? members : membersOf(item).filter((id) => !picked.includes(id));
    const first = Math.min(...candidates.map(age));
    const id = pick(candidates.filter((c) => age(c) === first));
    picked.push(id);
    pickedItems.add(item);
    for (const g of groupsOf(id)) groups.add(g);
  }
  return picked;
}
