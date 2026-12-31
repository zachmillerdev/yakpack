import { readFileSync } from "node:fs";
import { beforeEach, expect, test } from "vitest";
import { patch } from "./patch.mjs";

const read = (file) => JSON.parse(readFileSync(new URL(`../../src/games/wildcard/data/${file}.json`, import.meta.url), "utf8"));
let animals, categories;
beforeEach(() => ([animals, categories] = ["animals", "categories"].map(read)));

const row = (title) => animals.animals.find((r) => r[1] === title);
const indexOf = (id) => categories.categories.findIndex((c) => c.id === id);
const isIn = (title, id) => row(title)[5].includes(indexOf(id));
const drop = (title, ...ids) => (row(title)[5] = row(title)[5].filter((i) => !ids.map(indexOf).includes(i)));

test("the data has every answer its lists add (if not, run node scripts/wildcard/patch.mjs)", () => {
  expect(patch(animals, categories)).toEqual({ added: {}, unknown: [] });
});

test("adds an animal to a country, and to what follows from it", () => {
  drop("Corsac fox", "animal-of-kz", "mammal-of-kz");
  drop("Fox", "animal-of-kz", "mammal-of-kz");
  const before = categories.categories[indexOf("animal-of-kz")].count;
  const { added } = patch(animals, categories, { places: { KZ: ["Corsac fox"] }, traits: {} });
  expect(added).toEqual({ "animal-of-kz": ["Corsac fox", "Fox"], "mammal-of-kz": ["Corsac fox", "Fox"] });
  // Counted from who's in it now: the two it lost above are back.
  expect(categories.categories[indexOf("animal-of-kz")].count).toBe(before);
});

test("a group's word only comes from its own kind", () => {
  // A flying fox is a bat, and a caracal is only nicknamed a lynx.
  patch(animals, categories, { places: { IS: ["Indian flying fox", "Caracal"] }, traits: {} });
  expect(isIn("Indian flying fox", "animal-of-is")).toBe(true);
  expect(isIn("Lynx", "animal-of-is")).toBe(false);
  const fox = structuredClone(row("Fox")[5]);
  patch(animals, categories, { places: { PH: ["Indian flying fox"] }, traits: {} });
  expect(row("Fox")[5]).toEqual(fox);
});

test("adds a trait, and an endangered animal to its countries' rounds", () => {
  drop("Snow leopard", "endangered");
  const { added } = patch(animals, categories, { places: {}, traits: { endangered: { add: ["Snow leopard"] } } });
  expect(added.endangered).toEqual(["Snow leopard"]);
  expect(isIn("Snow leopard", "endangered-of-cn")).toBe(true);
});

test("says when no animal has that title", () => {
  expect(patch(animals, categories, { places: { KZ: ["Bobac marmot"] }, traits: {} }).unknown).toEqual(["Bobac marmot"]);
});
