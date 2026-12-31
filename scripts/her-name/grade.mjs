// Grades the answers in the categories in lists.mjs and the ones listed here: how readily each woman comes to mind for
// that question, so the first Harry Potter actress people think of scores 10 however famous she is, and one nobody
// remembers scores 100. Everywhere else a woman's points come from her fame alone (TIERS in settings.ts).
//   node scripts/her-name/grade.mjs          how many answers have no rating yet, and what it would cost
//   node scripts/her-name/grade.mjs --pay    rates them into grades.json
// Run it after build.mjs, then build again. Ratings (1 to 10) are by Claude Opus 5.6 with ANTHROPIC_API_KEY from .dev.vars;
// tiersOf turns them into points.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { CATEGORIES, promptOf } from "../../src/games/her-name/categories.ts";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const GRADES = path.join(HERE, "grades.json");
const read = (file) => (fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : {});

/** The graded categories, and how many of each one's best-known women Claude rates. The rest are after them, by fame. */
export const GRADED = {
  "grammy-winners": 320,
  marvel: 350,
  snl: 420,
  simpsons: 280,
  "sesame-street": 280,
  dwts: 240,
  "hot-ones": 200,
  horror: 600,
  christmas: 400,
  disney: 350,
  "time-cover": 330,
  "walk-of-fame": 420,
  "harry-potter": 200,
  bond: 200,
  "star-wars": 200,
  rappers: 200,
  "job-surnames": 250,
  "place-names": 200,
  "color-names": 200,
  friends: 200,
  "horror-story": 200,
  "white-lotus": 200,
  "game-of-thrones": 200,
  "the-office": 200,
  "black-mirror": 200,
  batman: 200,
  tarantino: 200,
  halftime: 200,
};

/**
 * The share of a category's women who score 10, up to 20, up to 35 and up to 60 (the rest score 100), and the most women
 * that can be, so a list of thousands still has only a few easy answers. A short list has at least 4 worth 10, and 8 worth up to 20.
 */
const SHARES = [
  { share: 0.06, most: 25, least: 4 },
  { share: 0.18, most: 100, least: 8 },
  { share: 0.4, most: 350 },
  { share: 0.7, most: 1200 },
];

/** Each woman's tier (0 to 4) in a category, from its women best known first and their ratings by Wikidata number. */
export function tiersOf(ids, ratings = {}) {
  const order = ids.map((id, i) => ({ i, rating: ratings[id] ?? 0 })).sort((a, b) => b.rating - a.rating || a.i - b.i);
  const upTo = SHARES.map(({ share, most, least = 0 }) => Math.max(least, Math.min(Math.round(ids.length * share), most)));
  const tiers = Array(ids.length);
  order.forEach(({ i }, place) => {
    const tier = upTo.findIndex((n) => place < n);
    tiers[i] = tier < 0 ? 4 : tier;
  });
  return tiers;
}

const PROMPT = `In a party game, players have 30 seconds to name one woman for a question, and score more the less obvious she is. Rate how readily each woman below would come to mind for an ordinary American adult as an answer to THIS question, from 1 to 10. Two things matter: how well known she is, and how strongly people connect her with this. A superstar few people would think of for this question rates in the middle; someone known mainly for it rates higher than her fame.

10: one of the first answers nearly everyone gives
8: a very common answer
6: many people would think of her
4: some would, after a moment
2: only fans would
1: almost nobody would

Use the whole scale, odd numbers too, and be sparing with 9 and 10. Reply with only one line per woman: her number, a space, her rating.

`;

async function main() {
  const { default: Anthropic } = await import("@anthropic-ai/sdk");
  const file = read(path.join(HERE, "../../src/games/her-name/data/women.json"));
  const grades = read(GRADES);
  const batches = [];
  for (const [id, most] of Object.entries(GRADED)) {
    let rank = 0;
    const women = file.categories[id].map((g, i) => file.women[(rank = i ? rank + g : g)]).slice(0, most);
    const missing = women.filter(([q]) => !(q in (grades[id] ?? {})));
    const { lead, title } = promptOf(
      /** @type {import("../../src/games/her-name/categories.ts").Category} */ (CATEGORIES.find((c) => c.id === id)),
    );
    for (let i = 0; i < missing.length; i += 150) batches.push({ id, question: `${lead}: ${title}`, women: missing.slice(i, i + 150) });
  }
  const count = batches.reduce((n, b) => n + b.women.length, 0);
  console.log(`${count} answers to rate in ${batches.length} calls, about $${(count * 0.00016).toFixed(2)}`);
  if (!count || !process.argv.includes("--pay")) return;

  const key = fs.readFileSync(path.join(HERE, "../../.dev.vars"), "utf8").match(/^ANTHROPIC_API_KEY\s*=\s*"?(.*?)"?\s*$/m)?.[1];
  const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY ?? key });
  let cost = 0;
  let rated = 0;
  await Promise.all(
    Array.from({ length: 8 }, async () => {
      for (let b; (b = batches.shift());) {
        const names = b.women.map(([, name, , born], i) => `${i + 1} ${name}${born ? ` (born ${born})` : ""}`).join("\n");
        const response = await client.messages.create({
          model: "claude-opus-5-6",
          max_tokens: 16000,
          output_config: { effort: "low" },
          messages: [{ role: "user", content: `${PROMPT}The question: "${b.question}"\n\n${names}` }],
        });
        cost += response.usage.input_tokens * 4e-6 + response.usage.output_tokens * 20e-6;
        const text = response.content.find((x) => x.type === "text")?.text ?? "";
        for (const [, n, rating] of text.matchAll(/^(\d+) (10|[1-9])\s*$/gm)) {
          const woman = b.women[Number(n) - 1];
          if (!woman) continue;
          (grades[b.id] ??= {})[woman[0]] = Number(rating);
          rated++;
        }
        // After each reply, so a failure doesn't lose what's paid for.
        fs.writeFileSync(GRADES, JSON.stringify(grades));
      }
    }),
  );
  console.log(`Rated ${rated} of ${count} for $${cost.toFixed(2)}. Now build again.`);
}
if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
