// Builds src/grading.json from the puzzles in public/index.html, so the page stays
// the single place you edit puzzles. Wrangler runs this before every deploy.
import { readFileSync, writeFileSync } from "node:fs";
import vm from "node:vm";

const html = readFileSync(new URL("../public/index.html", import.meta.url), "utf8");

function grab(re, name) {
  const m = html.match(re);
  if (!m) throw new Error(`Couldn't find ${name} in public/index.html`);
  return m[0];
}

const source = [
  grab(/const PUZZLES = \[[\s\S]*?\n\];/, "PUZZLES"),
  grab(/const MODES = \{[\s\S]*?\n\};/, "MODES"),
  ";({ PUZZLES, MODES })"
].join("\n");
const { PUZZLES, MODES } = vm.runInNewContext(source);

// Turn the puzzle's HTML into plain text for the grader.
const strip = (h) => h
  .replace(/<\/p>|<\/li>|<\/tr>/g, "\n")
  .replace(/<\/t[dh]>/g, " | ")
  .replace(/<li>/g, "- ")
  .replace(/<[^>]+>/g, "")
  .replace(/&[a-z]+;/g, " ")
  .replace(/\n{3,}/g, "\n\n")
  .trim();

const grading = {};
for (const p of PUZZLES) {
  const key = MODES[p.id] && MODES[p.id].key;
  if (!key) throw new Error(`Puzzle "${p.id}" has no grading notes in MODES`);
  grading[p.id] = { title: p.title, puzzle: strip(p.prompt), key };
}

writeFileSync(new URL("../src/grading.json", import.meta.url), JSON.stringify(grading, null, 2) + "\n");
console.log(`Wrote grading notes for ${Object.keys(grading).length} puzzles to src/grading.json`);
