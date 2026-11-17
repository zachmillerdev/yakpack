// Checks on Dibs' built data (scripts/dibs/build.mjs): the grids, the theme words and the word list.
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import WORDS from "./data/words";
import GRIDS from "./data/grids.json";
import THEME_WORDS from "./data/themes.json";
import { buildTrie, findPath, findWords, solve } from "./solver";
import { THEMES } from "./themes";
import { SIZES } from "./settings";

const grids = GRIDS as Record<string, Record<string, string[]>>;
const themeWords = THEME_WORDS as Record<string, string[]>;
const words = new Set(WORDS.split("\n"));
const NEED: Record<number, number> = { 5: 6, 6: 8 };

const blockedBase = fs
  .readFileSync(path.join(__dirname, "../../../scripts/dibs/blocked.txt"), "utf8")
  .split("\n")
  .filter((l) => l && !l.startsWith("#"));

describe("Dibs' data", () => {
  it("has a big word list, swear words included, without the blocked words", () => {
    expect(words.size).toBeGreaterThan(150_000);
    for (const w of ["cat", "pizza", "seashells", "conductor", "shit", "damn"]) expect(words.has(w)).toBe(true);
    for (const w of blockedBase) expect(words.has(w)).toBe(false);
  });

  it("has 200 grids for every theme and size", () => {
    for (const size of SIZES) {
      expect(Object.keys(grids[size]).sort()).toEqual(THEMES.map((t) => t.id).sort());
      for (const list of Object.values(grids[size])) expect(list).toHaveLength(200);
    }
  });

  // 4,800 grids: the problems are collected and checked once, and it gets longer than the usual 5 seconds, since
  // coverage (as CI runs it) slows the solver down a lot.
  it("hides the longest word in every grid, with enough theme words and no blocked words", { timeout: 60_000 }, () => {
    const blocked = buildTrie(blockedBase);
    // Every hidden word is 8+ letters, so only words that long could tie with or beat it.
    const long = buildTrie([...words].filter((w) => w.length >= 8));
    const problems: string[] = [];
    for (const size of SIZES)
      for (const [theme, list] of Object.entries(grids[size]))
        for (const entry of list) {
          const [letters, hidden] = entry.split(":");
          if (letters.length !== size * size) problems.push(`${entry}: ${letters.length} letters`);
          if (hidden.length < 8 || !words.has(hidden)) problems.push(`${entry}: hidden word isn't a long real word`);
          if (!findPath(letters, hidden)) problems.push(`${entry}: ${hidden} can't be traced`);
          if (findWords(letters, themeWords[theme]).length < NEED[size]) problems.push(`${entry}: too few theme words`);
          const rivals = [...solve(letters, long, hidden.length).keys()].filter((w) => w !== hidden);
          if (rivals.length) problems.push(`${entry}: as long or longer than ${hidden}: ${rivals.join(", ")}`);
          const bad = [...solve(letters, blocked).keys()];
          if (bad.length) problems.push(`${entry}: blocked ${bad.join(", ")}`);
        }
    expect(problems).toEqual([]);
  });

  it("puts the right words in each theme", () => {
    const must: Record<string, string[]> = {
      food: ["bread", "apple", "pizza", "rice"],
      animals: ["cat", "dog", "horse", "otter"],
      nature: ["newt", "nest", "molt", "lion", "giraffe", "fern"],
      body: ["arm", "knee", "elbow"],
      colors: ["red", "blue", "teal"],
      ocean: ["tide", "reef", "wave"],
      music: ["band", "drum", "tune"],
      garden: ["rose", "hoe", "seed"],
    };
    // Generous on purpose (a lion is nature too), but not anything goes.
    const mustNot: Record<string, string[]> = {
      food: ["piano", "comet"],
      colors: ["drum", "tuba"],
      body: ["comet", "tractor"],
    };
    for (const [theme, list] of Object.entries(must)) for (const w of list) expect(themeWords[theme], `${theme}: ${w}`).toContain(w);
    for (const [theme, list] of Object.entries(mustNot)) for (const w of list) expect(themeWords[theme], `${theme}: ${w}`).not.toContain(w);
    // Every theme word is a real word.
    for (const list of Object.values(themeWords)) for (const w of list) expect(words.has(w), w).toBe(true);
  });
});
