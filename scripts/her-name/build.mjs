// Builds Her name's data (src/games/her-name/data/women.json) from Wikidata and English Wikipedia:
//   node scripts/her-name/build.mjs
// Run it now and then (a few times a year) to pick up new women and fresh page views, then run the tests.
// Downloads are cached in scripts/her-name/.cache (git-ignored), so a rerun only fetches what's missing; delete the
// folder for a fresh pull. Takes about half an hour from scratch, mostly streaming last month's page views.
//
// Who's in: every woman (Wikidata: human, and female, a trans woman and the like; see people.mjs, which also lists
// people added or left out by hand) with a Wikipedia article in at least MIN_SITELINKS languages, plus anyone people.mjs adds.
// Fame: how readily people think of her (Claude's rating, from rate.mjs) and her English Wikipedia article's views on a
// typical day last month (the median day, from Wikimedia's monthly file, so news spikes don't count for much), mixed in
// fame.mjs. The list is sorted by it, best known first, so a woman's place in the list is her fame rank (see TIERS in
// settings.ts).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import { QUERIES } from "./queries.mjs";
import { BIRTH_YEARS, CATEGORY_FIXES, EXCLUDE, INCLUDE, WOMEN } from "./people.mjs";
import { DERIVED } from "./derived.mjs";
import { RATED, byFame } from "./fame.mjs";
import { CATEGORIES } from "../../src/games/her-name/categories.ts";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const CACHE = path.join(HERE, ".cache");
const OUT = path.join(HERE, "../../src/games/her-name/data/women.json");
const MIN_SITELINKS = 10;
const SPARQL = "https://qlever.dev/api/wikidata";
const AGENT = "yakpack-data-build/1.0 (https://yakpack.fun)";
const PREFIXES = `PREFIX wd: <http://www.wikidata.org/entity/> PREFIX wdt: <http://www.wikidata.org/prop/direct/>
PREFIX wikibase: <http://wikiba.se/ontology#> PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#>
PREFIX skos: <http://www.w3.org/2004/02/skos/core#> PREFIX schema: <http://schema.org/>
PREFIX p: <http://www.wikidata.org/prop/> PREFIX ps: <http://www.wikidata.org/prop/statement/> PREFIX pq: <http://www.wikidata.org/prop/qualifier/> `;
const ids = (list) => list.map((q) => `wd:${q}`).join(" ");
// A woman (see people.mjs for who counts), covered by enough Wikipedias, or added by hand.
const WOMAN = `?p wdt:P31 wd:Q5 .
  { ?p wdt:P21 ?gender . VALUES ?gender { ${ids(WOMEN)} } ?p wikibase:sitelinks ?s . FILTER(?s >= ${MIN_SITELINKS}) }
  UNION { VALUES ?p { ${ids(INCLUDE)} } ?p wikibase:sitelinks ?s . }
  FILTER(?p NOT IN (${EXCLUDE.map((q) => `wd:${q}`).join(", ")})) `;

fs.mkdirSync(CACHE, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function cached(name, fetcher) {
  const file = path.join(CACHE, name);
  if (fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, "utf8"));
  const value = await fetcher();
  fs.writeFileSync(file, JSON.stringify(value));
  return value;
}

async function sparql(query) {
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(`${SPARQL}?${new URLSearchParams({ query: PREFIXES + query })}`, {
      headers: { Accept: "application/sparql-results+json", "User-Agent": AGENT },
    });
    if (res.ok) return (await res.json()).results.bindings;
    if (attempt === 4) throw new Error(`Query failed (${res.status}): ${(await res.text()).slice(0, 300)}`);
    await sleep(5000 * attempt);
  }
}

const qid = (uri) => Number(uri.slice(uri.lastIndexOf("/Q") + 2));
const year = (v) => (v ? Number(v.match(/^(-?\d+)/)?.[1]) : null);

// ── 1. The women ───────────────────────────────────────────────────────
console.log("Women…");
const rows = await cached("women.json", () =>
  sparql(`SELECT ?p ?s (SAMPLE(?en) AS ?enLabel) (SAMPLE(?mul) AS ?mulLabel)
    (GROUP_CONCAT(DISTINCT ?alt; SEPARATOR="|") AS ?alts) (MIN(?b) AS ?born) (MIN(?d) AS ?died) (SAMPLE(?t) AS ?title)
    WHERE { ${WOMAN}
      OPTIONAL { ?p rdfs:label ?en . FILTER(LANG(?en) = "en") }
      OPTIONAL { ?p rdfs:label ?mul . FILTER(LANG(?mul) = "mul") }
      OPTIONAL { ?p skos:altLabel ?alt . FILTER(LANG(?alt) IN ("en", "mul")) }
      OPTIONAL { ?p wdt:P569 ?b } OPTIONAL { ?p wdt:P570 ?d }
      OPTIONAL { ?a schema:about ?p ; schema:isPartOf <https://en.wikipedia.org/> ; schema:name ?t . }
    } GROUP BY ?p ?s`),
);
const women = [];
// Wikidata sometimes gives a woman two rows (two sitelink counts while an edit settles): keep one, with every name.
const byId = new Map();
for (const r of rows) {
  // Shown as her English Wikipedia article's title (carefully kept, unlike labels, which are sometimes vandalized),
  // without notes like "(musician)"; the Wikidata names all count too.
  const label = r.enLabel?.value ?? r.mulLabel?.value;
  const title = r.title?.value.replace(/\s*\(.*\)$/, "");
  const name = title || label;
  if (!name || /^Q\d+$/.test(name)) continue; // No usable name: nobody could type her.
  const aliases = new Set([label, r.mulLabel?.value, ...(r.alts?.value ?? "").split("|")].filter(Boolean));
  aliases.delete(name);
  const id = qid(r.p.value);
  const twin = byId.get(id);
  if (twin) {
    twin.aliases = [...new Set([...twin.aliases, ...aliases])].filter((a) => a !== twin.name);
    twin.sitelinks = Math.max(twin.sitelinks, Number(r.s.value));
    continue;
  }
  const woman = {
    id,
    name,
    aliases: [...aliases],
    born: BIRTH_YEARS[`Q${id}`] ?? year(r.born?.value),
    died: year(r.died?.value),
    sitelinks: Number(r.s.value),
    title: r.title?.value ?? null,
  };
  byId.set(id, woman);
  women.push(woman);
}
console.log(`  ${women.length} women`);

// ── 2. Page views ──────────────────────────────────────────────────────
// From Wikimedia's monthly page view file for last month (human readers only), streamed and filtered on the way in:
// one ~6 GB download, but no rate limits (the API allows too few requests to fetch 72,000 articles in reasonable time).
// VIEWS_MONTH=2026-10 keeps an earlier month's (cached) views, for a change that shouldn't move anyone's fame tier.
const lastMonth = new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth() - 1, 1));
const month = process.env.VIEWS_MONTH ?? `${lastMonth.getUTCFullYear()}-${String(lastMonth.getUTCMonth() + 1).padStart(2, "0")}`;
console.log(`Page views (English Wikipedia, ${month})… this takes a while`);
const views = await cached(`views-median-${month}.json`, async () => {
  const wanted = new Set(women.map((w) => w.title?.replace(/ /g, "_")).filter(Boolean));
  const url = `https://dumps.wikimedia.org/other/pageview_complete/monthly/${month.slice(0, 4)}/${month}/pageviews-${month.replace("-", "")}-user.bz2`;
  // The file is sorted by wiki, so grep keeps just English Wikipedia's lines; bzip2 does the heavy lifting.
  const child = spawn("bash", ["-o", "pipefail", "-c", `curl -sfL -A '${AGENT}' '${url}' | bzip2 -dc | LC_ALL=C grep '^en\\.wikipedia '`]);
  // Each article's views per day of the month (desktop, mobile web and app added up).
  const days = {};
  let lines = 0;
  for await (const line of createInterface({ input: child.stdout })) {
    // "en.wikipedia Marie_Curie 20408 desktop 123456 A1B2…": wiki, title, page id, how it was read, the month's total,
    // and each day's views (a letter for the day, A = the 1st, then the count).
    const parts = line.split(" ");
    if (++lines % 5_000_000 === 0) console.log(`  ${(lines / 1e6).toFixed(0)}M English lines`);
    if (!wanted.has(parts[1])) continue;
    const perDay = (days[parts[1]] ??= Array.from({ length: 31 }, () => 0));
    for (const [, day, n] of (parts[5] ?? "").matchAll(/([A-Z[\\\]^_])(\d+)/g)) perDay[day.charCodeAt(0) - 65] += Number(n);
  }
  // Her typical day: the median, so a few days in the news don't make her a household name.
  const daysInMonth = new Date(Date.UTC(lastMonth.getUTCFullYear(), lastMonth.getUTCMonth() + 1, 0)).getUTCDate();
  const out = {};
  for (const [title, perDay] of Object.entries(days)) {
    const sorted = perDay.slice(0, daysInMonth).sort((a, b) => a - b);
    out[title] = sorted[Math.floor(daysInMonth / 2)];
  }
  const code = await new Promise((resolve) => (child.exitCode != null ? resolve(child.exitCode) : child.on("close", resolve)));
  // grep exits 1 when it matched nothing, which would mean the file was wrong.
  if (code !== 0) throw new Error(`Couldn't read the page views file (exit ${code}): ${url}`);
  console.log(`  ${Object.keys(out).length} of ${wanted.size} articles read`);
  return out;
});
// Women new since that file was read (the list grew, or the rules for who counts changed): their views from the API
// instead, the median of its last 30 days. There are usually few, so its tight rate limit is fine.
const missing = women.filter((w) => w.title && !(w.title.replace(/ /g, "_") in views)).map((w) => w.title.replace(/ /g, "_"));
if (missing.length) {
  console.log(`  ${missing.length} articles not in the cached file; asking the API`);
  for (let i = 0; i < missing.length; i += 50) {
    let params = {
      action: "query",
      format: "json",
      formatversion: "2",
      prop: "pageviews",
      pvipdays: "30",
      titles: missing.slice(i, i + 50).join("|"),
    };
    for (let page = 0; page < 20; page++) {
      const res = await fetch(`https://en.wikipedia.org/w/api.php?${new URLSearchParams(params)}`, { headers: { "User-Agent": AGENT } });
      if (res.status === 429) {
        await sleep(1000 * (Number(res.headers.get("retry-after")) || 10));
        continue;
      }
      if (!res.ok) throw new Error(`Page views failed (${res.status})`);
      const data = await res.json();
      for (const p of data.query?.pages ?? []) {
        if (!p.pageviews) continue;
        const days = Object.values(p.pageviews)
          .map((v) => v ?? 0)
          .sort((a, b) => a - b);
        views[p.title.replace(/ /g, "_")] = days[Math.floor(days.length / 2)] ?? 0;
      }
      if (!data.continue) break;
      params = { ...params, ...data.continue };
      await sleep(1000);
    }
  }
  fs.writeFileSync(path.join(CACHE, `views-median-${month}.json`), JSON.stringify(views));
}
const viewsOf = (w) => (w.title ? (views[w.title.replace(/ /g, "_")] ?? 0) : 0);

// Most read first; ties (and women without an English article) by how many languages cover her.
women.sort((a, b) => viewsOf(b) - viewsOf(a) || b.sitelinks - a.sitelinks || a.id - b.id);
// The most read with no rating yet, for rate.mjs. Then best known first, which is the list's order (fame.mjs).
const ratings = JSON.parse(fs.readFileSync(path.join(HERE, "known.json"), "utf8"));
const toRate = women.slice(0, RATED).filter((w) => !(w.id in ratings));
fs.writeFileSync(path.join(CACHE, "to-rate.json"), JSON.stringify(toRate.map(({ id, name, born }) => ({ id, name, born }))));
if (toRate.length) console.log(`  ${toRate.length} well-read women have no rating: run rate.mjs, then build again`);
women.splice(0, women.length, ...byFame(women, ratings));
const rankOf = new Map(women.map((w, i) => [w.id, i]));

// ── 3. Categories ──────────────────────────────────────────────────────
console.log("Categories…");
const categories = {};
for (const [id, pattern] of Object.entries(QUERIES)) {
  const found = await cached(`category-${id}.json`, async () =>
    (await sparql(`SELECT DISTINCT ?p WHERE { ${WOMAN} ${pattern} }`)).map((b) => qid(b.p.value)),
  );
  const fix = CATEGORY_FIXES[id] ?? {};
  const remove = new Set((fix.remove ?? []).map((q) => qid(`/${q}`)));
  const all = [...found.filter((q) => !remove.has(q)), ...(fix.add ?? []).map((q) => qid(`/${q}`))];
  const ranks = [...new Set(all.map((q) => rankOf.get(q)).filter((r) => r !== undefined))].sort((a, b) => a - b);
  // Stored as gaps between ranks (smaller numbers, a much smaller file).
  categories[id] = ranks.map((r, i) => (i ? r - ranks[i - 1] : r));
  console.log(`  ${id.padEnd(24)} ${ranks.length}`);
}

// Categories worked out from the list itself (derived.mjs): names, years, and mixes of the ones above.
const members = Object.fromEntries(
  Object.entries(categories).map(([id, gaps]) => {
    let rank = 0;
    return [id, new Set(gaps.map((g, i) => (rank = i ? rank + g : g)))];
  }),
);
const buildYear = new Date().getUTCFullYear();
for (const [id, belongs] of Object.entries(DERIVED)) {
  const ranks = women.flatMap((w, rank) => (belongs(w, (c) => members[c].has(rank), buildYear) ? [rank] : []));
  categories[id] = ranks.map((r, i) => (i ? r - ranks[i - 1] : r));
  console.log(`  ${id.padEnd(24)} ${ranks.length}`);
}

// ── 4. Write ───────────────────────────────────────────────────────────
const data = {
  built: new Date().toISOString().slice(0, 10),
  // [Wikidata number, name, other names, born, died], best known first.
  women: women.map((w) => [w.id, w.name, w.aliases, w.born, w.died]),
  categories,
};
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(data));
console.log(`Wrote ${path.relative(process.cwd(), OUT)} (${(fs.statSync(OUT).size / 1e6).toFixed(1)} MB)`);

// Who can be a day's Woman of the day (worker/her-name-featured.ts), small enough for the Worker: for each category,
// its Familiar women (+2: ranks 300 to 1,499) in fame order, topped up from Under the radar (to 5,999) if there are
// too few, each with her English Wikipedia title. [Wikidata number, title] pairs. Keep the ranks in step with TIERS
// in src/games/her-name/settings.ts. For a sport, not an actress, singer or model who also did one (Brenda Song's
// taekwondo): she still counts as an answer, but isn't who the day is about.
const FEATURED_PER_CATEGORY = 30;
const SPORTS = new Set(CATEGORIES.filter((c) => [c.group].flat().includes("sport")).map((c) => c.id));
const performs = (rank) => ["actresses", "singers", "models"].some((id) => members[id].has(rank));
const featured = {};
for (const [id, gaps] of Object.entries(categories)) {
  let rank = 0;
  const titled = gaps.map((g, i) => (rank = i ? rank + g : g)).filter((r) => women[r].title && !(SPORTS.has(id) && performs(r)));
  const picks = [...titled.filter((r) => r >= 300 && r < 1500), ...titled.filter((r) => r >= 1500 && r < 6000)];
  featured[id] = picks.slice(0, FEATURED_PER_CATEGORY).map((r) => [women[r].id, women[r].title]);
}
const FEATURED_OUT = path.join(path.dirname(OUT), "featured.json");
fs.writeFileSync(FEATURED_OUT, JSON.stringify(featured));
console.log(`Wrote ${path.relative(process.cwd(), FEATURED_OUT)} (${Math.round(fs.statSync(FEATURED_OUT).size / 1e3)} kB)`);
