// Whether what someone might type counts in a round, by the game's own code: for the nightly run, to try nicknames, typos and
// near misses without playing. Slice, Wildcard and Her name.
//   node scripts/try-guesses.mjs slice spotify-beyonce "crazy in luv" halo
import { readFileSync } from "node:fs";
import { runnerImport } from "vite";

/** Loads the site's own code, the way its build does (Node alone can't). */
const load = async (path) => /** @type {Record<string, any>} */ ((await runnerImport(path)).module);
const data = (path) => JSON.parse(readFileSync(path, "utf8"));

/** For each game: a round's id to a function giving what a guess counts as, or null. */
const GAMES = {
  slice: async (id) => {
    const { getCategory, matchTyped } = await load("./src/games/slice/categories.ts");
    const category = getCategory(id);
    if (!category) return null;
    if (!category.list) return (guess) => category.answers[matchTyped(category, guess)]?.label;
    const { LISTS } = await load("./src/games/slice/lists.ts");
    const { findIn } = await load("./src/lib/pick.ts");
    return (guess) => {
      const pick = findIn(LISTS[category.list].options, guess);
      if (!pick) return null;
      return category.answers.find((a) => a.id === pick.id || a.altIds?.includes(pick.id))?.label;
    };
  },
  wildcard: async (id) => {
    const { getCategory } = await load("./src/games/wildcard/categories.ts");
    if (!getCategory(id)) return null;
    const { parseAnimals } = await load("./src/games/wildcard/animals.ts");
    const animals = parseAnimals(data("src/games/wildcard/data/animals.json"));
    return (guess) => {
      const g = animals.judge(guess, id);
      return g.result === "counted" ? `${g.animal.name}, ${g.points} points` : null;
    };
  },
  "her-name": async (id) => {
    const { parseWomen } = await load("./src/games/her-name/women.ts");
    const women = parseWomen(data("src/games/her-name/data/women.json"));
    const ranks = women.categories.get(id) && new Set(women.categories.get(id));
    if (!ranks) return null;
    return (guess) => {
      const woman = women.find(guess);
      return woman && ranks.has(woman.rank) ? woman.name : null;
    };
  },
};

const [game, id, ...guesses] = process.argv.slice(2);
const judge = guesses.length ? await GAMES[game]?.(id) : null;
if (!judge) {
  console.error("Usage: node scripts/try-guesses.mjs <slice|wildcard|her-name> <round's id> <guess> …");
  process.exit(1);
}
for (const guess of guesses) console.log(`${guess} → ${judge(guess) ?? "doesn't count"}`);
