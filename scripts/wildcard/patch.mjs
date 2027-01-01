// Adds missing answers to Wildcard's built data without a rebuild, which needs downloads only Zach's computer has:
//   1. Put the animal (its Wikipedia article's title) in the list the build reads: EXTRA_PLACES_BY_ANIMAL in animals.mjs
//      for a country, or a category's `add` in TRAIT_FIXES (trait-fixes.mjs) for a trait.
//   2. node scripts/wildcard/patch.mjs          puts what the data is missing from those lists in it, and says what
//      node scripts/wildcard/patch.mjs --check  only says what's missing
// An animal also joins what follows from it: Mammal found in…, Endangered animal found in…, the pairs and continents,
// and its group's word (Corsac fox brings Fox). A rebuild can find a few more. It never removes an answer or adds a round.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ALSO, ENDANGERED_ONLY_IN, EVERYWHERE, EXTRA_PLACES, FAMOUS, NO_PLACES, NOT_KIN, NOT_PLACES, normalize } from "./animals.mjs";
import { COMBOS, ENDANGERED_PLACE, GROUP_CATEGORIES, NARROW_PLACE_KINDS, PLACE_KINDS, PLACE_PAIRS, PLACES } from "./categories.mjs";
import { fameOfViews } from "../../src/games/wildcard/settings.ts";
import { FAMOUS_VIEWS, KNOWN, tiersFor } from "./fame.mjs";
import { TRAIT_FIXES } from "./trait-fixes.mjs";

const CONTINENTS = {
  Africa: "ZA KE TZ UG RW BW NA ZM ZW MG EG MA ET CD CM GA",
  "South America": "CO EC PE BR VE BO AR CL",
  "North America": "US CA MX CU CR PA BZ GL",
  Asia: "RU TR IN CN JP KR TW TH VN MY ID PH LK NP MN IL SA BD MM KH KZ EG",
};
const word = (title) => title.replace(/\s*\(.*\)$/, "");

/**
 * Puts the lists' missing answers in the data (changes both files' contents), and says which. A word's missing other
 * meanings (ALSO) are under "also".
 * @param {any} animals animals.json
 * @param {any} categories categories.json
 * @param {{ places?: Record<string, string[]>, traits?: Record<string, { add?: string[], remove?: string[] }> }} [lists]
 * @returns {{ added: Record<string, string[]>, unknown: string[] }} by category
 */
export function patch(animals, categories, { places = EXTRA_PLACES, traits = TRAIT_FIXES } = {}) {
  const rows = animals.animals;
  const list = categories.categories;
  const at = new Map(list.map((c, i) => [c.id, i]));
  const byTitle = new Map(rows.map((r, i) => [r[1], i]));
  const cardOf = (i) => animals.shown[i] ?? word(rows[i][1]);
  const isIn = (i, id) => at.has(id) && rows[i][5].includes(at.get(id));
  /** @type {Record<string, string[]>} */
  const added = {};
  const unknown = new Set();
  const join = (i, id) => {
    if (!at.has(id) || isIn(i, id)) return false;
    rows[i][5].push(at.get(id));
    (added[id] ??= []).push(rows[i][1]);
    return true;
  };

  /** What an animal's in because of its places and traits. */
  const follow = (i) => {
    const inPlace = (iso) => isIn(i, `animal-of-${iso.toLowerCase()}`);
    const self = (yes) => new Set(yes ? [i] : []);
    const c = {
      cat: (id) => self(isIn(i, id)),
      place: (iso) => self(inPlace(iso)),
      continent: (name) => self(CONTINENTS[name].split(" ").some(inPlace)),
    };
    const fits = (rule, ...args) => rule(...args, c).has(i);
    const pet = EVERYWHERE.includes(rows[i][1]);
    for (const iso of PLACES) {
      if (!inPlace(iso)) continue;
      for (const [kind, , rule] of NARROW_PLACE_KINDS) if (fits(rule, self(true))) join(i, `${kind}-of-${iso.toLowerCase()}`);
      const homes = ENDANGERED_ONLY_IN[rows[i][1]];
      if (!pet && (!homes || homes.includes(iso)) && fits(ENDANGERED_PLACE[2], self(true))) join(i, `endangered-of-${iso.toLowerCase()}`);
    }
    for (const [kind, a, b] of PLACE_PAIRS) {
      const rule = [...PLACE_KINDS, ...NARROW_PLACE_KINDS].find(([k]) => k === kind)?.[2];
      if (rule && fits(rule, self(inPlace(a) || inPlace(b)))) join(i, `${kind}-of-${a.toLowerCase()}-${b.toLowerCase()}`);
    }
    // The mixes made only of places and other categories.
    for (const [id, , rule] of COMBOS) if (/-of-|^endangered-/.test(id) && fits(rule)) join(i, id);
  };

  // Group words, by their word: an animal named "… fox" makes Fox live where it does, if it's in all of Fox's own
  // groups (a flying fox isn't). A species only takes its subspecies' places (the build's rule, by Latin name here).
  const groups = GROUP_CATEGORIES.filter(([, , , o]) => !o?.prehistoric).map(([id]) => at.get(id));
  const groupsOf = (i) => groups.filter((g) => rows[i][5].includes(g));
  const words = new Map();
  for (const i of rows.keys()) {
    const n = normalize(cardOf(i));
    // Not a Latin one (Antilope), which no one means by an antelope.
    if (!n.includes(" ") && !rows[i][4].includes(n) && rows[i][5].length && !words.has(n)) words.set(n, i);
  }
  for (const [typed, title] of Object.entries(FAMOUS)) if (byTitle.has(title)) words.set(normalize(typed), byTitle.get(title));
  const wordsOf = (i) => {
    if (NOT_KIN.includes(rows[i][1])) return [];
    // Its main name only: by its nicknames, a caracal is a lynx.
    const name = normalize(cardOf(i));
    return [words.get(name.slice(name.lastIndexOf(" ") + 1))].filter((g) => {
      if (g == null || g === i || NO_PLACES.includes(rows[g][1]) || EVERYWHERE.includes(rows[g][1])) return false;
      const own = groupsOf(g);
      if (!own.length || !own.every((x) => rows[i][5].includes(x))) return false;
      const species = rows[g][4].filter((n) => n.split(" ").length === 2);
      return !species.length || species.some((s) => rows[i][4].some((n) => n.startsWith(`${s} `)));
    });
  };

  const touched = new Set();
  const find = (title) => byTitle.get(title) ?? (unknown.add(title), undefined);
  for (const [iso, titles] of Object.entries(places))
    for (const title of titles) {
      const i = find(title);
      if (i == null || NOT_PLACES[title]?.includes(iso) || !join(i, `animal-of-${iso.toLowerCase()}`)) continue;
      touched.add(i);
      for (const g of wordsOf(i)) if (join(g, `animal-of-${iso.toLowerCase()}`)) touched.add(g);
    }
  for (const [id, { add = [] }] of Object.entries(traits))
    for (const title of add) {
      const i = find(title);
      if (i != null && join(i, id)) touched.add(i);
    }
  for (const i of touched) follow(i);

  for (const id of Object.keys(added)) recount(animals, categories, id);

  // The animals a word also means (the first in ALSO is the one it's already the name of).
  for (const [typed, [, ...titles]] of Object.entries(ALSO)) {
    const word = normalize(typed);
    for (const title of titles) {
      const i = find(title);
      if (i == null || animals.also[word]?.includes(i)) continue;
      (animals.also[word] ??= []).push(i);
      (added.also ??= []).push(`${typed}: ${title}`);
    }
  }
  return { added, unknown: [...unknown] };
}

/** A category's counts and tiers, as the build works them out (step 10 in build.mjs), once its answers have changed. */
export function recount(animals, categories, id) {
  const i = categories.categories.findIndex((c) => c.id === id);
  const { retired, ...cat } = categories.categories[i];
  for (const key of ["tiers", "count", "known", "famous"]) delete cat[key];
  const members = [...animals.animals.entries()].filter(([, r]) => r[5].includes(i));
  const pets = new Set(cat.kind === "place" ? animals.everywhere : []);
  const listed = members.filter(
    ([k, r]) => !pets.has(k) && r[1] !== "Passerine" && (animals.shown[k] || !r[4].includes(normalize(word(r[1])))),
  );
  const tiers = tiersFor(listed.map(([k, r]) => animals.fame[k] ?? fameOfViews(r[2])));
  categories.categories[i] = {
    ...cat,
    ...(tiers && { tiers }),
    ...(retired && { retired }),
    count: members.length,
    known: members.filter(([, r]) => r[2] >= KNOWN).length,
    famous: members.filter(([, r]) => r[2] >= FAMOUS_VIEWS).length,
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const DATA = path.join(path.dirname(fileURLToPath(import.meta.url)), "../../src/games/wildcard/data");
  const [a, c] = ["animals.json", "categories.json"].map((f) => path.join(DATA, f));
  const [animals, categories] = [a, c].map((f) => JSON.parse(fs.readFileSync(f, "utf8")));
  const check = process.argv.includes("--check");
  const { added, unknown } = patch(animals, categories);
  if (unknown.length) {
    console.error(`No animal titled ${unknown.join(", ")}: use its Wikipedia article's title.`);
    process.exit(1);
  }
  for (const [id, titles] of Object.entries(added)) console.log(`${id}: ${titles.join(", ")}`);
  if (!Object.keys(added).length) console.log("Nothing missing.");
  else if (check) process.exitCode = 1;
  else {
    fs.writeFileSync(a, JSON.stringify(animals));
    fs.writeFileSync(c, JSON.stringify(categories));
    console.log("Saved. Add tests for them (data.test.ts), then run the checks.");
  }
}
