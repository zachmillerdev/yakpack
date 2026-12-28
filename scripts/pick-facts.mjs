// This week's 15 facts for the weekly run to check against their sources: 9 Ballpark answers, and the categories 3
// Wildcard animals and 3 of Her name's women are in. Goes through each list in a set order, a few a week, so everything
// gets a turn before anything comes round again.
//   node scripts/pick-facts.mjs
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { runnerImport } from "vite";

/** How many of the best-known animals and women get a turn: mistakes there are the ones players meet. */
const KNOWN = 1_000;

/** `count` of `items` for a week (any whole number), in an order that adding or removing a few hardly changes. */
export function turn(items, count, week, idOf) {
  const hash = (item) =>
    createHash("sha256")
      .update(String(idOf(item)))
      .digest("hex");
  const order = items.map((item) => ({ item, key: hash(item) })).sort((a, b) => (a.key < b.key ? -1 : 1));
  return Array.from({ length: Math.min(count, items.length) }, (_, i) => order[(week * count + i) % order.length].item);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const load = async (path) => /** @type {Record<string, any>} */ ((await runnerImport(path)).module);
  const data = (path) => JSON.parse(readFileSync(path, "utf8"));
  const week = Math.floor(Date.now() / (7 * 24 * 60 * 60 * 1000));

  const { QUESTIONS } = await load("./src/games/ballpark/questions.ts");
  console.log("Ballpark (src/games/ballpark/questions.ts)");
  for (const q of turn(QUESTIONS, 9, week, (q) => q.id)) {
    console.log(`- ${q.id}: ${q.prompt}\n  ${q.answerText}. ${q.explanation}\n  ${q.source.label}: ${q.source.url}`);
  }

  const { parseAnimals } = await load("./src/games/wildcard/animals.ts");
  const wildcard = await load("./src/games/wildcard/categories.ts");
  const animals = parseAnimals(data("src/games/wildcard/data/animals.json"));
  const inCategory = wildcard.CATEGORIES.filter((c) => !c.retired && c.kind !== "letter");
  console.log("\nWildcard (scripts/wildcard/)");
  const knownAnimals = [...animals.all].sort((a, b) => b.fame - a.fame).slice(0, KNOWN);
  for (const animal of turn(knownAnimals, 3, week, (a) => a.id)) {
    const fits = inCategory.filter((c) => animals.answerFor(animal, c.id)).map((c) => c.title);
    console.log(`- ${animal.name}: ${fits.join("; ")}`);
  }

  const { parseWomen } = await load("./src/games/her-name/women.ts");
  const herName = await load("./src/games/her-name/categories.ts");
  const women = parseWomen(data("src/games/her-name/data/women.json"));
  console.log("\nHer name (scripts/her-name/)");
  for (const woman of turn(women.all.slice(0, KNOWN), 3, week, (w) => w.id)) {
    const fits = herName.CATEGORIES.filter((c) => !c.retired && women.categories.get(c.id)?.includes(woman.rank)).map((c) => c.title);
    console.log(`- ${woman.name} (${woman.born ?? "?"}–${woman.died ?? ""}): ${fits.join("; ")}`);
  }
}
