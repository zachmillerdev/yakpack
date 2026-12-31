// Builds Dibs' data, in src/games/dibs/data/:
//   words.ts    every word that counts (ENABLE, a public-domain word list, minus scripts/dibs/blocked.txt)
//   themes.json each theme's words (THEMES in src/games/dibs/themes.ts), worth double
//   grids.json  the pre-made grids, 200 per theme per size: letters, plus the hidden long word
//
//   node scripts/dibs/build.mjs               everything (new grids, so only before any games are saved)
//   node scripts/dibs/build.mjs --words-only  just words.ts (after changing blocked.txt), keeping the grids
//   node scripts/dibs/build.mjs --themes-only words.ts and themes.json (after changing a theme), keeping the grids
//   node scripts/dibs/build.mjs --fix-grids   rebuild only the grids that break a rule (each in its own place), keeping
//                                             the rest, so saved games still point at the same letters; a new theme
//                                             (added at the end of THEMES) gets its grids here too
//
// Theme words and hidden words are listed by Claude (Claude Opus 5.5, reading ANTHROPIC_API_KEY from .dev.vars),
// then kept only if they're real words in the list. Claude's answers are cached in scripts/dibs/.cache (git-ignored),
// so a rerun costs nothing unless you delete the cache or add a theme. The game itself never calls Claude.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import Anthropic from "@anthropic-ai/sdk";
import { THEMES } from "../../src/games/dibs/themes.ts";
import { SIZES } from "../../src/games/dibs/settings.ts";
import { buildTrie, solve } from "../../src/games/dibs/solver.ts";
import { backUpAtExit } from "../backup.mjs";

backUpAtExit();

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, "../..");
const CACHE = path.join(HERE, ".cache");
const OUT = path.join(ROOT, "src/games/dibs/data");
const GRIDS_PER_THEME = 200;
/** What a grid needs, by size: theme words findable in it (not counting the hidden word), and words in all. */
const NEED = { 5: { theme: 10, words: 60 }, 6: { theme: 14, words: 100 } };
fs.mkdirSync(CACHE, { recursive: true });
fs.mkdirSync(OUT, { recursive: true });

// ── 1. The words ──────────────────────────────────────────────────────────
const enableFile = path.join(CACHE, "enable1.txt");
if (!fs.existsSync(enableFile)) {
  console.log("Downloading ENABLE…");
  const res = await fetch("https://raw.githubusercontent.com/dolph/dictionary/master/enable1.txt");
  if (!res.ok) throw new Error(`Couldn't download ENABLE (${res.status})`);
  fs.writeFileSync(enableFile, await res.text());
}
const blockedBase = fs
  .readFileSync(path.join(HERE, "blocked.txt"), "utf8")
  .split("\n")
  .filter((l) => l && !l.startsWith("#"));
const blocked = new Set(blockedBase.flatMap((w) => [w, `${w}s`, `${w}es`, `${w}ed`, `${w}ing`, `${w}er`, `${w}ers`]));
const words = fs
  .readFileSync(enableFile, "utf8")
  .split(/\r?\n/)
  .filter((w) => /^[a-z]{3,15}$/.test(w) && !blocked.has(w));
const dictionary = new Set(words);
// A TypeScript module (one long string), so the Worker and the tests can both import it. Only the Worker does: the
// browser gets each grid's words from the server.
fs.writeFileSync(
  path.join(OUT, "words.ts"),
  `// Built by scripts/dibs/build.mjs from ENABLE. Every word that counts, one per line.\nexport default ${JSON.stringify(words.join("\n"))};\n`,
);
console.log(`Words: ${words.length}`);
if (process.argv.includes("--words-only")) process.exit(0);

// ── 2. Theme words and hidden words, from Claude ─────────────────────────
const env = Object.fromEntries(
  fs
    .readFileSync(path.join(ROOT, ".dev.vars"), "utf8")
    .split("\n")
    .map((l) => l.match(/^(\w+)\s*=\s*"?(.*?)"?\s*$/))
    .filter((m) => m != null)
    .map((m) => [m[1], m[2]]),
);
const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY ?? env.ANTHROPIC_API_KEY });

/** Ask Claude for a list of words, cached by `name`. */
async function askWords(name, prompt) {
  const file = path.join(CACHE, `${name}.json`);
  if (fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, "utf8"));
  const response = await client.messages.create({
    model: "claude-opus-5-5",
    max_tokens: 16000,
    output_config: {
      effort: "low",
      format: {
        type: "json_schema",
        schema: {
          type: "object",
          properties: { words: { type: "array", items: { type: "string" } } },
          required: ["words"],
          additionalProperties: false,
        },
      },
    },
    messages: [{ role: "user", content: prompt }],
  });
  if (response.stop_reason === "refusal") throw new Error(`Claude declined "${name}"`);
  const text = response.content.find((b) => b.type === "text")?.text ?? "{}";
  const list = JSON.parse(text).words.map((w) => w.toLowerCase().trim());
  fs.writeFileSync(file, JSON.stringify(list));
  return list;
}

const RULES =
  "Single words only: lowercase, letters a-z, no spaces, hyphens or proper nouns. Only words an ordinary adult player would recognize; nothing offensive.";

/** A word and its simple family, when they're words: the root under -ed, -d, -ing, -s, -es, -er or -ers, and plurals. */
function wordFamily(w) {
  const out = new Set([w]);
  for (const suffix of ["ed", "d", "ing", "s", "es", "er", "ers"]) {
    if (!w.endsWith(suffix)) continue;
    const stem = w.slice(0, -suffix.length);
    for (const root of [stem, `${stem}e`]) if (root.length >= 3 && dictionary.has(root)) out.add(root);
  }
  const plurals = [];
  for (const r of out) for (const plural of [`${r}s`, `${r}es`]) if (dictionary.has(plural)) plurals.push(plural);
  for (const p of plurals) out.add(p);
  return out;
}

/**
 * Other forms of a word that are words: with -y, -er, -ers, -ed, -ing, -ist, -ists, -al or -ful (dropping a final e, or
 * doubling a final consonant: DRUMMER), and -ier/-iest/-ied/-ies for a word ending in y (JAZZY → JAZZIER).
 */
function wordForms(w) {
  const stems = new Set([w]);
  if (w.endsWith("e")) stems.add(w.slice(0, -1));
  if (/[^aeiou][aeiou][^aeiouwxy]$/.test(w)) stems.add(w + w.at(-1));
  const out = new Set();
  for (const stem of stems) for (const suffix of ["y", "er", "ers", "ed", "ing", "ist", "ists", "al", "ful"]) out.add(stem + suffix);
  for (const f of [w, ...out]) if (f.endsWith("y")) for (const suffix of ["ier", "iest", "ied", "ies"]) out.add(f.slice(0, -1) + suffix);
  return [...out].filter((f) => f.length >= 3 && f.length <= 12 && dictionary.has(f));
}

/** Run tasks a few at a time. */
async function pool(tasks, limit = 4) {
  const out = [];
  let i = 0;
  await Promise.all(
    Array.from({ length: limit }, async () => {
      while (i < tasks.length) {
        const k = i++;
        out[k] = await tasks[k]();
      }
    }),
  );
  return out;
}

console.log("Theme and hidden words (Claude, cached)…");
const themeWords = {};
const hiddenWords = {};
/** Plurals added by rule, not listed by Claude: reviewed below. */
const autoPlurals = {};
await pool(
  THEMES.map((t) => async () => {
    const [short, long, hidden, more] = await Promise.all([
      askWords(
        `theme-${t.id}-short`,
        `List about 250 common English words of 3 to 5 letters that clearly belong to the theme "${t.title}" (${t.describe}). Include everyday short words and their common plurals. ${RULES}`,
      ),
      askWords(
        `theme-${t.id}-long`,
        `List about 200 common English words of 6 to 9 letters that clearly belong to the theme "${t.title}" (${t.describe}). ${RULES}`,
      ),
      askWords(
        `hidden-${t.id}`,
        `List about 120 well-known English words of exactly 8 or 9 letters related to the theme "${t.title}" (${t.describe}). They'll be the hidden bonus word in a word-search game, so each must be a word most adults know instantly. ${RULES}`,
      ),
      // A generous second pass: in the game, a theme word scores double, and players expect any word they'd connect
      // with the theme to count, even loosely (a lion is nature too).
      askWords(
        `theme-${t.id}-more`,
        `In a word game, words that fit the theme "${t.title}" (${t.describe}) score double, and players expect any word they'd reasonably connect with the theme to count. Be generous: include things, actions, qualities, places and loosely related words, not just the obvious ones. List about 400 common English words of 3 to 9 letters that fit, with their common plurals. ${RULES}`,
      ),
    ]);
    const set = new Set();
    const listed = new Set([...short, ...long, ...more]);
    autoPlurals[t.id] = [];
    for (const w of listed) {
      if (!dictionary.has(w)) continue;
      set.add(w);
      // Plurals count too, when they're words (and fit: see the review below).
      // ("-es" only where English uses it: after ss, x, z, ch, sh; a word ending in one s is likely plural already. Otherwise "scar" would bring in "scares".)
      const plural = /(ss|x|z|ch|sh)$/.test(w) ? `${w}es` : `${w}s`;
      if (dictionary.has(plural) && !set.has(plural)) {
        set.add(plural);
        if (!listed.has(plural)) autoPlurals[t.id].push(plural);
      }
    }
    themeWords[t.id] = [...set].sort();
    hiddenWords[t.id] = [...new Set(hidden)].filter((w) => dictionary.has(w) && w.length >= 8 && w.length <= 9);
    console.log(`  ${t.id.padEnd(9)} ${String(themeWords[t.id].length).padStart(4)} theme words, ${hiddenWords[t.id].length} hidden words`);
  }),
);
// The best words always count for their theme, with their simple word family (SPONSORED brings in SPONSOR and
// SPONSORS): otherwise a grid's best word could be worth less than a short word next to it.
for (const t of THEMES) {
  const set = new Set(themeWords[t.id]);
  for (const w of hiddenWords[t.id]) for (const f of wordFamily(w)) set.add(f);
  themeWords[t.id] = [...set].sort();
}
// Other forms of the theme words (JAZZY from JAZZ, ROCKER from ROCK) count when they fit the theme: every real word made
// with a common ending is a candidate, and Claude keeps the ones a player would connect with it (not ROCKY for Music).
await pool(
  THEMES.map((t) => async () => {
    const set = new Set(themeWords[t.id]);
    const candidates = [...new Set(themeWords[t.id].flatMap(wordForms))].filter((w) => !set.has(w)).sort();
    for (let i = 0, part = 0; i < candidates.length; i += 600, part++) {
      const chunk = candidates.slice(i, i + 600);
      const kept = await askWords(
        `theme-${t.id}-forms-${part}`,
        `In a word game, words that fit the theme "${t.title}" (${t.describe}) score double, and players expect any word they'd reasonably connect with the theme to count. The words below are other forms of the theme's words (like "jazzy" from "jazz"). Return every one a player would reasonably connect with the theme. Leave out the ones that mean something unrelated (like "rocky" for music). ${RULES}\n\nWords: ${chunk.join(", ")}`,
      );
      const inChunk = new Set(chunk);
      for (const w of kept) if (inChunk.has(w)) set.add(w);
    }
    themeWords[t.id] = [...set].sort();
  }),
);
// The plurals added by rule get a review: Claude drops the ones that don't fit the theme (PUNKS for Music: punk the
// music has no plural) or are odd words (CALMNESSES). Unless Claude listed one itself, or it's a best word's.
const bestFamily = (id) => new Set(hiddenWords[id].flatMap((w) => [...wordFamily(w)]));
await pool(
  THEMES.map((t) => async () => {
    const plurals = [...new Set(autoPlurals[t.id])].sort();
    const keep = bestFamily(t.id);
    const drop = new Set();
    for (let i = 0, part = 0; i < plurals.length; i += 600, part++) {
      const chunk = plurals.slice(i, i + 600);
      const kept = new Set(
        await askWords(
          `theme-${t.id}-plurals-${part}`,
          `In a word game, words that fit the theme "${t.title}" (${t.describe}) score double. The plurals below were added automatically from the theme's words. Return the ones a player would reasonably connect with the theme as a plural (like "drums" for music). Leave out plurals that don't fit the theme (like "punks" for music: punk the music has no plural) and odd plurals hardly anyone uses (like "calmnesses"). ${RULES}\n\nWords: ${chunk.join(", ")}`,
        ),
      );
      for (const w of chunk) if (!kept.has(w) && !keep.has(w)) drop.add(w);
    }
    themeWords[t.id] = themeWords[t.id].filter((w) => !drop.has(w));
  }),
);

// Last say, by hand: scripts/dibs/theme-words.txt adds or removes words for a theme.
for (const line of fs.readFileSync(path.join(HERE, "theme-words.txt"), "utf8").split("\n")) {
  const m = line
    .replace(/#.*/, "")
    .trim()
    .match(/^([+-])\s*(\w+):\s*([a-z]+)$/);
  if (!m) {
    if (line.replace(/#.*/, "").trim()) throw new Error(`theme-words.txt: can't read "${line}"`);
    continue;
  }
  const [, sign, theme, word] = m;
  if (!themeWords[theme]) throw new Error(`theme-words.txt: no theme "${theme}"`);
  if (sign === "+" && !dictionary.has(word)) throw new Error(`theme-words.txt: "${word}" isn't a word`);
  const set = new Set(themeWords[theme]);
  if (sign === "+") set.add(word);
  else set.delete(word);
  themeWords[theme] = [...set].sort();
  // A word taken off a theme isn't its best word either (--fix-grids then replaces grids hiding it).
  if (sign === "-") hiddenWords[theme] = hiddenWords[theme].filter((w) => w !== word);
}

// Themes that include others (Nature includes every animal).
for (const t of THEMES)
  for (const other of t.includes ?? []) themeWords[t.id] = [...new Set([...themeWords[t.id], ...themeWords[other]])].sort();
// In the order of THEMES, not the order Claude's answers came back in, so a rebuild only changes the file if a word does.
fs.writeFileSync(path.join(OUT, "themes.json"), JSON.stringify(Object.fromEntries(THEMES.map((t) => [t.id, themeWords[t.id]]))));
if (process.argv.includes("--themes-only")) {
  for (const t of THEMES) console.log(`  ${t.id.padEnd(9)} ${String(themeWords[t.id].length).padStart(4)} theme words in all`);
  process.exit(0);
}

// ── 3. Grids ──────────────────────────────────────────────────────────────
// Letters for filling in: English letter frequencies, nudged toward the theme's own letters.
const ENGLISH = {
  e: 12,
  t: 9,
  a: 8,
  o: 8,
  i: 7,
  n: 7,
  s: 6,
  r: 6,
  h: 5,
  d: 4,
  l: 4,
  u: 3,
  c: 3,
  m: 3,
  f: 2,
  y: 2,
  w: 2,
  g: 2,
  p: 2,
  b: 2,
  v: 1,
  k: 1,
  x: 0.2,
  j: 0.2,
  q: 0.1,
  z: 0.1,
};
const trie = buildTrie(words);
const blockedTrie = buildTrie(blocked);
const rand = (n) => Math.floor(Math.random() * n);

function weightsFor(themeList) {
  const w = { ...ENGLISH };
  const counts = {};
  let total = 0;
  for (const word of themeList)
    for (const ch of word) {
      counts[ch] = (counts[ch] ?? 0) + 1;
      total++;
    }
  for (const ch in counts) w[ch] = (w[ch] ?? 0) + (counts[ch] / total) * 60;
  const entries = Object.entries(w);
  const sum = entries.reduce((s, [, v]) => s + v, 0);
  return () => {
    let r = Math.random() * sum;
    for (const [ch, v] of entries) if ((r -= v) <= 0) return ch;
    return "e";
  };
}

/** Lay `word` along a random path of free (or matching) cells; true if it fit. */
function place(cells, size, word) {
  const near = [];
  for (let r = 0; r < size; r++)
    for (let c = 0; c < size; c++) {
      const list = [];
      for (let dr = -1; dr <= 1; dr++)
        for (let dc = -1; dc <= 1; dc++) {
          const rr = r + dr;
          const cc = c + dc;
          if ((dr || dc) && rr >= 0 && rr < size && cc >= 0 && cc < size) list.push(rr * size + cc);
        }
      near.push(list);
    }
  const shuffle = (a) => {
    for (let i = a.length - 1; i > 0; i--) {
      const j = rand(i + 1);
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  const used = new Set();
  const pathCells = [];
  const go = (cell, i) => {
    if (used.has(cell) || (cells[cell] && cells[cell] !== word[i])) return false;
    used.add(cell);
    pathCells.push(cell);
    if (i === word.length - 1) return true;
    for (const n of shuffle([...near[cell]])) if (go(n, i + 1)) return true;
    used.delete(cell);
    pathCells.pop();
    return false;
  };
  for (const start of shuffle([...cells.keys()])) {
    if (go(start, 0)) {
      for (const [k, cell] of pathCells.entries()) cells[cell] = word[k];
      return true;
    }
  }
  return false;
}

function makeGrid(size, themeId) {
  const themeSet = new Set(themeWords[themeId]);
  const short = themeWords[themeId].filter((w) => w.length >= 3 && w.length <= 5);
  const hidden = hiddenWords[themeId];
  const letter = weightsFor(themeWords[themeId]);
  for (let attempt = 0; attempt < 2000; attempt++) {
    const cells = Array.from({ length: size * size }, () => "");
    const secret = hidden[rand(hidden.length)];
    if (!place(cells, size, secret)) continue;
    // A few theme words laid in on purpose, so the theme is always worth looking for.
    for (let k = 0; k < size - 2; k++) place(cells, size, short[rand(short.length)]);
    for (let i = 0; i < cells.length; i++) if (!cells[i]) cells[i] = letter();
    const letters = cells.join("");
    const check = checkGrid(size, themeSet, letters, secret);
    if (!check) continue;
    return { letters: letters.toUpperCase(), hidden: secret, ...check };
  }
  return null;
}

/**
 * Whether a grid keeps every rule: no blocked words, the hidden word in it and the longest word there, enough words,
 * and enough theme words besides the hidden one (one of them 5+ letters). Its word and theme-word counts if so.
 */
function checkGrid(size, themeSet, letters, secret) {
  const need = NEED[size];
  if (solve(letters, blockedTrie).size) return null;
  const found = solve(letters, trie);
  if (!found.has(secret) || found.size < need.words) return null;
  // The hidden word is the longest word in the grid: nothing else as long, let alone longer.
  if (!isLongest(found, secret)) return null;
  const themed = [...found.keys()].filter((w) => w !== secret && themeSet.has(w));
  if (themed.length < need.theme || !themed.some((w) => w.length >= 5)) return null;
  return { words: found.size, themed: themed.length };
}

/** Whether `secret` is the longest word found, with nothing else as long. */
function isLongest(found, secret) {
  for (const w of found.keys()) if (w !== secret && w.length >= secret.length) return false;
  return true;
}

// Rebuilding only the grids that break a rule: each is replaced in its own place (same id), and the rest are kept as
// they are. KEEP lists grids never to touch, because they've been played (a Daily, say), even if they break a rule.
if (process.argv.includes("--fix-grids")) {
  // The Dailies played so far (each day's grid is in the daily table): Daily #1 and #2.
  const KEEP = new Set(["5-nature-199", "5-ocean-66"]);
  const grids = JSON.parse(fs.readFileSync(path.join(OUT, "grids.json"), "utf8"));
  let fixed = 0;
  let failed = 0;
  for (const size of SIZES)
    for (const t of THEMES) {
      // A new theme: no grids yet, so all of them are made below.
      const list = (grids[size][t.id] ??= []);
      const seen = new Set(list.map((e) => e.split(":")[0]));
      for (const [i, entry] of list.entries()) {
        const [letters, secret] = entry.split(":");
        const themeSet = new Set(themeWords[t.id]);
        const hidden = secret.toLowerCase();
        if (KEEP.has(`${size}-${t.id}-${i}`)) continue;
        if (hiddenWords[t.id].includes(hidden) && checkGrid(size, themeSet, letters.toLowerCase(), hidden)) continue;
        /** @type {ReturnType<typeof makeGrid>} */
        let g = null;
        for (let tries = 0; tries < 20 && (!g || seen.has(g.letters)); tries++) g = makeGrid(size, t.id);
        if (!g) {
          failed++;
          continue;
        }
        seen.add(g.letters);
        list[i] = `${g.letters}:${g.hidden}`;
        fixed++;
      }
      // Up to GRIDS_PER_THEME, adding at the end (so the grids before keep their ids).
      for (let misses = 0; list.length < GRIDS_PER_THEME && misses < 50;) {
        const g = makeGrid(size, t.id);
        if (!g || seen.has(g.letters)) {
          misses++;
          continue;
        }
        seen.add(g.letters);
        list.push(`${g.letters}:${g.hidden}`);
        fixed++;
      }
      if (list.length < GRIDS_PER_THEME) console.log(`  ${size}×${size} ${t.id}: only ${list.length} grids could be made`);
      console.log(`  ${size}×${size} ${t.id.padEnd(9)} done (${fixed} fixed so far, ${failed} couldn't be)`);
    }
  fs.writeFileSync(path.join(OUT, "grids.json"), JSON.stringify(grids));
  console.log(`Fixed ${fixed} grids${failed ? `; ${failed} couldn't be (still breaking a rule)` : ""}.`);
  process.exit(0);
}

console.log("Grids…");
const grids = {};
for (const size of SIZES) {
  grids[size] = {};
  for (const t of THEMES) {
    const list = [];
    const seen = new Set();
    let misses = 0;
    while (list.length < GRIDS_PER_THEME && misses < 50) {
      const g = makeGrid(size, t.id);
      if (!g || seen.has(g.letters)) {
        misses++;
        continue;
      }
      seen.add(g.letters);
      list.push(g);
    }
    grids[size][t.id] = list.map((g) => `${g.letters}:${g.hidden}`);
    const avg = (k) => (list.reduce((s, g) => s + g[k], 0) / Math.max(1, list.length)).toFixed(0);
    console.log(
      `  ${size}×${size} ${t.id.padEnd(9)} ${String(list.length).padStart(3)} grids · ~${avg("words")} words, ~${avg("themed")} theme words`,
    );
  }
}
fs.writeFileSync(path.join(OUT, "grids.json"), JSON.stringify(grids));
for (const f of ["words.ts", "themes.json", "grids.json"]) {
  console.log(`Wrote src/games/dibs/data/${f} (${(fs.statSync(path.join(OUT, f)).size / 1e3).toFixed(0)} KB)`);
}
