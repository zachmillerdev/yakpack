// Rates the most read women who have no rating yet, into known.json (see fame.mjs):
//   node scripts/her-name/rate.mjs         how many there are, and what it would cost
//   node scripts/her-name/rate.mjs --pay   rates them
// Run it after build.mjs, which leaves the ones with no rating in .cache/to-rate.json, then build again. Only new women
// are asked about (all 10,000 cost about $1.60), by Claude Opus 5.6 with ANTHROPIC_API_KEY from .dev.vars.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import Anthropic from "@anthropic-ai/sdk";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const KNOWN = path.join(HERE, "known.json");
const read = (file) => JSON.parse(fs.readFileSync(file, "utf8"));
const known = read(KNOWN);
const missing = read(path.join(HERE, ".cache/to-rate.json")).filter((w) => !(w.id in known));
console.log(`${missing.length} women to rate, about $${(missing.length * 0.00016).toFixed(2)}`);
if (!missing.length || !process.argv.includes("--pay")) process.exit();

const PROMPT = `In a party game, players get a category (like "Singer" or "Born in the 1980s") and two minutes to name as many women as they can. Rate how readily each woman below comes to mind for an ordinary American adult, from 1 to 10. Judge what people would think of, not how often she's looked up online: someone in the news, or in a new show, still rates low if few people could come up with her name.

10: nearly everyone names her early (Taylor Swift)
8: every adult knows her and would think of her easily
6: most adults know her, but she isn't an early answer
4: many adults have heard of her, few would come up with her name
2: only fans of her field would come up with her
1: only specialists know the name

Use the whole scale, odd numbers too. Each has her birth year, if known. Reply with only one line per woman: her number, a space, her rating.

`;
const key = fs.readFileSync(path.join(HERE, "../../.dev.vars"), "utf8").match(/^ANTHROPIC_API_KEY\s*=\s*"?(.*?)"?\s*$/m)?.[1];
const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY ?? key });
let cost = 0;
let rated = 0;
const save = () => {
  const lines = Object.entries(known).map(([id, rating]) => `  "${id}": ${rating}`);
  fs.writeFileSync(KNOWN, `{\n${lines.join(",\n")}\n}\n`);
};

const lists = Array.from({ length: Math.ceil(missing.length / 150) }, (_, i) => missing.slice(i * 150, (i + 1) * 150));
await Promise.all(
  Array.from({ length: 8 }, async () => {
    while (lists.length) {
      const list = lists.shift();
      const names = list.map((w, i) => `${i + 1} ${w.name}${w.born ? ` (born ${w.born})` : ""}`).join("\n");
      const response = await client.messages.create({
        model: "claude-opus-5-6",
        max_tokens: 16000,
        output_config: { effort: "low" },
        messages: [{ role: "user", content: PROMPT + names }],
      });
      cost += response.usage.input_tokens * 4e-6 + response.usage.output_tokens * 20e-6;
      const text = response.content.find((b) => b.type === "text")?.text ?? "";
      for (const [, n, rating] of text.matchAll(/^(\d+) (10|[1-9])\s*$/gm)) {
        const woman = list[Number(n) - 1];
        if (!woman) continue;
        known[woman.id] = Number(rating);
        rated++;
      }
      // After each reply, so a failure doesn't lose what's paid for.
      save();
    }
  }),
);
console.log(`Rated ${rated} of ${missing.length} for $${cost.toFixed(2)}. Now build again.`);
