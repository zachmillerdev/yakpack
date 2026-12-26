// Rates the well-known animals that have no rating yet, into known.json (see fame.mjs):
//   node scripts/wildcard/rate.mjs         how many there are, and what it would cost
//   node scripts/wildcard/rate.mjs --pay   rates them
// Run it after build.mjs brings new page views, then build again. Only new animals are asked about (all 5,900 cost
// $0.75), by Claude Opus 5.6 with ANTHROPIC_API_KEY from .dev.vars. Book use comes from Google Books (free, no key).
// Breeds aren't rated: their lists go by views.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import Anthropic from "@anthropic-ai/sdk";
import { RATED_VIEWS } from "../../src/games/wildcard/settings.ts";
import { normalize } from "./animals.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, "../..");
const KNOWN = path.join(HERE, "known.json");
const read = (file) => JSON.parse(fs.readFileSync(file, "utf8"));
const { animals, shown, words } = read(path.join(ROOT, "src/games/wildcard/data/animals.json"));
const { categories } = read(path.join(ROOT, "src/games/wildcard/data/categories.json"));
const known = read(KNOWN);

// ── 1. Who's missing, and the names people use for them ──────────────────
const breeds = new Set(categories.flatMap((c, i) => (c.kind === "breed" ? [i] : [])));
const animalWords = new Set(words);
// Each name's animal: the most read (the list's order) that has it.
const owner = new Map();
animals.forEach(([, title, , names], i) => {
  for (const n of [...names, normalize(title)]) if (!owner.has(n)) owner.set(n, i);
});
const missing = [];
animals.forEach(([id, title, views, names, , cats], i) => {
  if (views < RATED_VIEWS || id in known || cats.some((c) => breeds.has(c))) return;
  const card = (shown[i] ?? title).replace(/\s*\(.*\)$/, "").toLowerCase();
  // By its short name too, when that means this animal (Giant panda is "panda").
  const parts = card.split(" ");
  const short = parts.map((_, k) => parts.slice(k).join(" ")).findLast((n) => n !== card && owner.get(n) === i);
  const rated = short ? [card, short] : [card];
  missing.push({ id, rated, inBooks: [...new Set([...rated, ...names.filter((n) => animalWords.has(n))])] });
});
const toRate = missing.flatMap((a) => a.rated.map((name) => ({ id: a.id, name })));
console.log(`${missing.length} animals to rate, about $${(toRate.length * 0.00013).toFixed(2)}`);
if (!missing.length || !process.argv.includes("--pay")) process.exit();

const chunks = (list, size) => Array.from({ length: Math.ceil(list.length / size) }, (_, i) => list.slice(i * size, (i + 1) * size));
/** Runs `job` on each item, `at` of them at once. */
async function each(items, at, job) {
  const queue = [...items];
  await Promise.all(
    Array.from({ length: at }, async () => {
      while (queue.length) await job(queue.shift());
    }),
  );
}

// ── 2. Book use (Google Books, 2010–2019), in uses per billion words ──────
// It can't look up a name with an apostrophe, or of more than 5 words (a hyphen counts as one).
const canLookUp = (n) => !/['’‘ʻ,()+*/:.]/.test(n) && n.split(/[ -]/).length + (n.match(/-/g)?.length ?? 0) <= 5;
const books = new Map();
await each(chunks([...new Set(missing.flatMap((a) => a.inBooks))].filter(canLookUp), 50), 4, async (names) => {
  const url = `https://books.google.com/ngrams/json?year_start=2010&year_end=2019&corpus=en&smoothing=0&case_insensitive=true&content=${encodeURIComponent(names.join(","))}`;
  for (let tries = 1; ; tries++) {
    const response = await fetch(url).catch(() => null);
    if (response?.ok) {
      for (const n of names) books.set(n, 0);
      for (const { ngram, timeseries } of await response.json()) {
        const n = ngram
          .toLowerCase()
          .replace(/ \(all\)$/, "")
          .replace(/\s*-\s*/g, "-");
        const uses = (timeseries.reduce((a, b) => a + b, 0) / timeseries.length) * 1e9;
        if (books.has(n)) books.set(n, Math.max(books.get(n), uses));
      }
      return;
    }
    if (tries === 5) throw new Error(`Google Books: ${response?.status ?? "no answer"}`);
    await new Promise((r) => setTimeout(r, 10_000 * tries));
  }
});

// ── 3. Claude's ratings ──────────────────────────────────────────────────
const PROMPT = `In a party game, players get a category (like "Bird" or "Animal of Brazil") and 30 seconds to name an animal that fits. Rate how readily each animal below comes to mind for an ordinary American adult, from 1 to 10. Judge the name as an animal, ignoring other meanings (a seal is the sea animal, a crane the bird). Judge what people would think of, not how interesting the animal is or how often it's looked up online: strange animals that are popular on the internet still rate low if few people would come up with them.

10: a small child names it (dog)
8: every adult would think of it easily
6: most adults know it, but it isn't an early answer
4: many adults have heard of it, few would come up with it
2: only animal enthusiasts would come up with it
1: only specialists know the name

Use the whole scale, odd numbers too. Reply with only one line per animal: its number, a space, its rating.

`;
const key = fs.readFileSync(path.join(ROOT, ".dev.vars"), "utf8").match(/^ANTHROPIC_API_KEY\s*=\s*"?(.*?)"?\s*$/m)?.[1];
const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY ?? key });
const ratings = new Map();
let cost = 0;
await each(chunks(toRate, 150), 5, async (list) => {
  const response = await client.messages.create({
    model: "claude-opus-5-6",
    max_tokens: 16000,
    output_config: { effort: "low" },
    messages: [{ role: "user", content: PROMPT + list.map((a, i) => `${i + 1} ${a.name}`).join("\n") }],
  });
  cost += response.usage.input_tokens * 4e-6 + response.usage.output_tokens * 20e-6;
  if (response.stop_reason !== "end_turn") throw new Error(`Claude stopped: ${response.stop_reason}`);
  const text = response.content.find((b) => b.type === "text")?.text ?? "";
  for (const [, n, rating] of text.matchAll(/^(\d+) (10|[1-9])\s*$/gm)) {
    const id = list[Number(n) - 1]?.id;
    if (id) ratings.set(id, Math.max(ratings.get(id) ?? 0, Number(rating)));
  }
});

for (const a of missing) {
  if (!ratings.has(a.id)) continue;
  const uses = a.inBooks.filter((n) => books.has(n)).map((n) => books.get(n));
  const most = uses.length ? Math.max(...uses) : null;
  known[a.id] = [ratings.get(a.id), most === null ? null : Number(most.toFixed(most < 100 ? 1 : 0))];
}
const lines = Object.entries(known).map(([id, [rating, uses]]) => `  "${id}": [${rating}, ${uses}]`);
fs.writeFileSync(KNOWN, `{\n${lines.join(",\n")}\n}\n`);
console.log(`Rated ${ratings.size} for $${cost.toFixed(2)}. Now build again.`);
