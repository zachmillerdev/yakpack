// Builds Wildcard's data (src/games/wildcard/data/animals.json and categories.json) from Wikidata, English
// Wikipedia, GBIF and published trait tables:
//   node scripts/wildcard/build.mjs                  everything, fetching whatever isn't cached yet
//   node scripts/wildcard/build.mjs --no-fetch-gbif  GBIF sightings from the cache only (for a quick rebuild)
// Run it now and then (a few times a year) for fresh page views, then run the tests.
// Downloads are cached in scripts/wildcard/.cache (git-ignored), so a rerun only fetches what's missing; delete a file
// there to fetch it again. From an empty cache it takes a few hours, most of it GBIF (each country's species, about
// 7,000 requests, then one per animal missing from those lists); from a full cache, a few minutes plus page views.
//
// Needs, besides the network:
//   ELEDATA   the folder of the AVONET bird trait data and BirdLife range maps (Tobias et al. 2022, "ELEData"),
//             downloaded by hand from figshare: https://doi.org/10.6084/m9.figshare.16586228 (default ~/Desktop/ELEData).
//             Uses TraitData/AVONET1_BirdLife.csv and SpatialData/{AllSpeciesBirdLifeMaps2019,CountryBehrmannMeterGrid_WGS84_land}.csv.
//   PV_FILE   optional: a local copy of last month's page view file (pageviews-YYYYMM-user.bz2), instead of streaming it.
//   VIEWS_MONTH=2026-11  optional: use that month's (cached) views.
//
// Who's in: every animal taxon (Wikidata, below Animalia) with an English Wikipedia article covered by 5+ languages,
// plus everything with an English article below the groups categories are made from (queries.mjs GROUPS), pets and
// farm animals (animals.mjs), group words like Eagle or Crab (Wikidata "common name" items the rules below fit), and
// dog, horse, cat and farm breeds. Animals under 1 view a day are left out unless a small category needs them.
// Views: the article's on a typical day last month (the median day, from Wikimedia's monthly file).
// Fame, which sets an animal's points: its views mixed with Claude's rating and book use, from known.json (fame.mjs).
// Animals that became well read since have no rating yet: rate.mjs adds them, then build again.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import { allowedTypos, distance, sameStarts, singulars } from "../../src/games/wildcard/typos.ts";
import { RATED_VIEWS, TIERS } from "../../src/games/wildcard/settings.ts";
import { mixFame } from "./fame.mjs";
import { BREEDS, GROUPS, QUERIES, groupQuery } from "./queries.mjs";
import { RANGE_CATEGORIES, TRAIT_FIXES, TRAIT_KIN } from "./trait-fixes.mjs";
import {
  BLOCKED_NAMES,
  TYPO_WORDS,
  DOMESTIC,
  EXTRA_PLACES,
  FAMOUS,
  HUMAN,
  JUNK_REDIRECT,
  KINDS,
  NICKNAMES,
  ALSO,
  NO_PLACES,
  EVERYWHERE,
  NOT_PLACES,
  ENDANGERED_ONLY_IN,
  NOT_KIN,
  NOT_PREHISTORIC,
  SECTION_REDIRECT,
  SHOWN,
  TOO_WIDE,
  NO_ANSWER,
  NOT_ANIMALS,
  STATUS_FIXES,
  WORDMAP,
  normalize,
} from "./animals.mjs";
import {
  BREED_CATEGORIES,
  NOT_BREEDS,
  COMBOS,
  COUNTRY_NAMES,
  GROUP_CATEGORIES,
  CATEGORY_WORDS,
  OWN_COUNTS,
  NAME_RULES,
  NAMED_AFTER_PERSON,
  PERSON_NAME,
  PERSON_NAME_AT,
  OVERLAP_GROUPS,
  BREED_TIER_SHARES,
  MIN_FAMOUS,
  MIN_EASY,
  PLACE_BAR,
  PLACE_KINDS,
  NARROW_PLACE_KINDS,
  PLACES,
  RETIRED,
  PLACE_PAIRS,
  ENDANGERED_PLACE,
  TRAIT_CATEGORIES,
  inter,
  minus,
  union,
} from "./categories.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const CACHE = path.join(HERE, ".cache");
const OUT = path.join(HERE, "../../src/games/wildcard/data");
const ELEDATA = process.env.ELEDATA ?? path.join(os.homedir(), "Desktop/ELEData");
const FETCH_GBIF = !process.argv.includes("--no-fetch-gbif");
const SPARQL = "https://qlever.dev/api/wikidata";
const AGENT = "yakpack-data-build/1.0 (https://yakpack.fun)";
const PREFIXES = `PREFIX wd: <http://www.wikidata.org/entity/> PREFIX wdt: <http://www.wikidata.org/prop/direct/>
PREFIX wikibase: <http://wikiba.se/ontology#> PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#>
PREFIX skos: <http://www.w3.org/2004/02/skos/core#> PREFIX schema: <http://schema.org/> `;
// Lines in views a day: "known" and "famous" in the category counts; below KEEP an animal is left out.
const KNOWN = 5;
const FAMOUS_VIEWS = 100;
const KEEP = 1;
// Taxon ranks too broad to name as an answer.
const TOO_BROAD_RANKS = [
  "kingdom",
  "subkingdom",
  "infrakingdom",
  "superphylum",
  "phylum",
  "subphylum",
  "infraphylum",
  "superclass",
  "class",
  "subclass",
  "infraclass",
];
// A category with fewer members than this at KEEP views keeps all its members, however obscure.
const SMALL_CATEGORY = 100;
// Group words (Eagle) fit a category when this share of the animals named "… eagle" are in it.
const GROUP_WORD_SHARE = 0.8;
// Genera, families and the ranks between: they take traits from the species below them.
const GROUP_RANKS = new Set(["genus", "subgenus", "subtribe", "tribe", "subfamily", "family", "superfamily"]);
// Pets and farm animals join a category holding this share of their group.
const DOMESTIC_SHARE = 0.9;

fs.mkdirSync(CACHE, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const started = Date.now();

async function cached(name, fetcher) {
  const file = path.join(CACHE, name);
  if (fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, "utf8"));
  const value = await fetcher();
  fs.writeFileSync(file, JSON.stringify(value));
  return value;
}

// A Wikidata query's result as a table, cached as the raw TSV. Items come back as "Q123", text without its quotes.
async function query(name, sparql) {
  const file = path.join(CACHE, `${name}.tsv`);
  if (!fs.existsSync(file)) {
    console.log(`  querying ${name}…`);
    for (let attempt = 1; ; attempt++) {
      const res = await fetch(SPARQL, {
        method: "POST",
        headers: { Accept: "text/tab-separated-values", "User-Agent": AGENT, "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ query: PREFIXES + sparql }),
      });
      if (res.ok) {
        fs.writeFileSync(file, await res.text());
        break;
      }
      const text = await res.text();
      if (attempt === 4) throw new Error(`Query ${name} failed (${res.status}): ${text.slice(0, 300)}`);
      // QLever allows 10 minutes of query time an hour, and says how long to wait when it's used up.
      const wait = Number(text.match(/retry in (\d+)s/)?.[1] ?? 0);
      if (wait) console.log(`  QLever busy; waiting ${wait}s`);
      await sleep(wait ? (wait + 5) * 1000 : 5000 * attempt);
    }
  }
  const cell = (c) => {
    if (c.startsWith("<")) return c.match(/\/(Q\d+)>$/)?.[1] ?? c.slice(1, -1);
    if (c.startsWith('"')) return c.slice(1, c.lastIndexOf('"')).replace(/\\(.)/g, (_, x) => ({ t: "\t", n: "\n" })[x] ?? x);
    return c;
  };
  return fs
    .readFileSync(file, "utf8")
    .split("\n")
    .slice(1)
    .filter(Boolean)
    .map((line) => line.split("\t").map(cell));
}

async function download(name, url) {
  const file = path.join(CACHE, name);
  if (!fs.existsSync(file)) {
    console.log(`  downloading ${name}…`);
    const res = await fetch(url, { headers: { "User-Agent": AGENT } });
    if (!res.ok) throw new Error(`Download failed (${res.status}): ${url}`);
    fs.writeFileSync(file, Buffer.from(await res.arrayBuffer()));
  }
  return file;
}

// A tab-separated table with a header row, as objects. The trait tables are Latin-1.
function readTable(file, sep = "\t", /** @type {BufferEncoding} */ encoding = "latin1") {
  const [head, ...lines] = fs.readFileSync(file, encoding).split(/\r?\n/).filter(Boolean);
  const keys = head.split(sep).map((k) => k.replace(/^"|"$/g, ""));
  return lines.map((l) => Object.fromEntries(l.split(sep).map((v, i) => [keys[i], v.replace(/^"|"$/g, "")])));
}

async function wikipedia(params) {
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(
      `https://en.wikipedia.org/w/api.php?${new URLSearchParams({ format: "json", formatversion: "2", ...params })}`,
      {
        headers: { "User-Agent": AGENT },
      },
    );
    if (res.ok) return res.json();
    if (attempt === 6) throw new Error(`Wikipedia failed (${res.status})`);
    await sleep(1000 * (Number(res.headers.get("retry-after")) || 5 * attempt));
  }
}

const stripNote = (title) => title.replace(/\s*\(.*\)$/, "");

// ── 1. The animals ─────────────────────────────────────────────────────
console.log("Animals (Wikidata)…");
/** id → { id, title, sci, rank, kind: "taxon" | "domestic" | "group" | "breed" } */
const animals = new Map();
const add = (id, title, kind = "taxon") => {
  if (!animals.has(id)) animals.set(id, { id, title, sci: null, rank: null, kind });
  return animals.get(id);
};
for (const [t, , title, sci, rank] of await query("taxa", QUERIES.taxa)) {
  const a = add(t, title);
  a.sci ??= sci || null;
  a.rank ??= rank || null;
}
const group = {};
for (const [name, q] of Object.entries(GROUPS)) {
  const rows = await query(`group-${name}`, groupQuery(q));
  group[name] = new Set(rows.map(([t]) => t));
  for (const [t, title] of rows) add(t, title);
}
const latinNames = new Set();
const ownLatin = new Map(); // id → its Latin names, lowercase
for (const [t, sci] of await query("latin", QUERIES.latin)) {
  latinNames.add(sci.toLowerCase());
  (ownLatin.get(t) ?? ownLatin.set(t, new Set()).get(t)).add(sci.toLowerCase());
  if (animals.has(t)) animals.get(t).sci ??= sci;
}
console.log(`  ${animals.size} taxa`);
const taxa = new Set(animals.keys());
// The tree of life between them (a taxon can have two parents), for what's below a group.
const childrenOf = new Map();
const parentsOf = new Map();
for (const [t, p] of await query("parents", QUERIES.parents)) {
  (childrenOf.get(p) ?? childrenOf.set(p, []).get(p)).push(t);
  (parentsOf.get(t) ?? parentsOf.set(t, []).get(t)).push(p);
}
/** Everything below these taxa, and the taxa themselves. */
const below = (ids) => {
  const out = new Set(ids);
  const stack = [...out];
  while (stack.length)
    for (const k of childrenOf.get(stack.pop()) ?? [])
      if (!out.has(k)) {
        out.add(k);
        stack.push(k);
      }
  return out;
};

const fossils = new Set((await query("fossils", QUERIES.fossils)).map(([t]) => t));
const statusOf = new Map();
for (const [t, st] of await query("status", QUERIES.status)) (statusOf.get(st) ?? statusOf.set(st, new Set()).get(st)).add(t);
// Found again after being listed extinct (Gould's mouse is also Vulnerable): not extinct.
{
  const ex = statusOf.get("Q237350") ?? new Set();
  const alive = [...statusOf].filter(([st]) => st !== "Q237350" && st !== "Q239509").flatMap(([, s]) => [...s]);
  for (const id of alive) ex.delete(id);
}
const gbifId = new Map();
for (const [t, g] of await query("gbif-ids", QUERIES.gbifIds)) if (!gbifId.has(t)) gbifId.set(t, g);
const parentOf = new Map((await query("subspecies", QUERIES.subspecies)).map(([t, p]) => [t, p]));
const commonNames = await query("common-names", QUERIES.commonNames);
const breedRows = await query("breeds", QUERIES.breeds);
const continentRows = await query("continents", QUERIES.continents);

// Titles we need items for that aren't taxa (pets filed outside the tree, FAMOUS words): ask Wikipedia.
const byTitle = new Map();
for (const a of animals.values()) byTitle.set(a.title, a.id);
for (const [t, title] of commonNames) if (!byTitle.has(title)) byTitle.set(title, t);
const lookups = [...new Set([...Object.keys(DOMESTIC), ...Object.values(FAMOUS), ...Object.values(NICKNAMES)])].filter(
  (t) => !byTitle.has(t),
);
const itemsOf = async (titles) => {
  const out = {};
  for (let i = 0; i < titles.length; i += 50) {
    const data = await wikipedia({
      action: "query",
      prop: "pageprops",
      ppprop: "wikibase_item|disambiguation",
      titles: titles.slice(i, i + 50).join("|"),
    });
    for (const p of data.query?.pages ?? []) {
      if (p.pageprops?.wikibase_item && !("disambiguation" in p.pageprops)) out[p.title] = p.pageprops.wikibase_item;
    }
  }
  return out;
};
const items = await cached("title-items.json", () => itemsOf(lookups));
// Titles added to the lists since the cache was made: looked up now, and saved with the rest.
{
  const askedFile = path.join(CACHE, "title-items-asked.json");
  const asked = new Set(fs.existsSync(askedFile) ? JSON.parse(fs.readFileSync(askedFile, "utf8")) : []);
  const fresh = lookups.filter((t) => !(t in items) && !asked.has(t));
  if (fresh.length) {
    Object.assign(items, await itemsOf(fresh));
    for (const t of fresh) asked.add(t);
    fs.writeFileSync(path.join(CACHE, "title-items.json"), JSON.stringify(items));
    fs.writeFileSync(askedFile, JSON.stringify([...asked]));
  }
}
for (const [title, id] of Object.entries(items)) if (!byTitle.has(title)) byTitle.set(title, id);
const idOf = (title) => byTitle.get(title);
// Famous animals Wikidata has no IUCN status for (title → status item).
for (const [title, st] of Object.entries(STATUS_FIXES)) {
  if (!idOf(title)) throw new Error(`STATUS_FIXES: no animal titled ${title}`);
  (statusOf.get(st) ?? statusOf.set(st, new Set()).get(st)).add(idOf(title));
}

// ── 2. Page views ──────────────────────────────────────────────────────
// From Wikimedia's monthly page view file for last month (human readers only), streamed and filtered on the way in.
const lastMonth = new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth() - 1, 1));
const month = process.env.VIEWS_MONTH ?? `${lastMonth.getUTCFullYear()}-${String(lastMonth.getUTCMonth() + 1).padStart(2, "0")}`;
const wantedTitles = new Set([...animals.values()].map((a) => a.title));
for (const [, title] of commonNames) wantedTitles.add(title);
for (const [, , title] of breedRows) wantedTitles.add(title);
for (const title of byTitle.keys()) wantedTitles.add(title);
console.log(`Page views (English Wikipedia, ${month})…`);
const views = await cached(`views-median-${month}.json`, async () => {
  const wanted = new Set([...wantedTitles].map((t) => t.replace(/ /g, "_")));
  const url = `https://dumps.wikimedia.org/other/pageview_complete/monthly/${month.slice(0, 4)}/${month}/pageviews-${month.replace("-", "")}-user.bz2`;
  const source = process.env.PV_FILE ? `bzip2 -dc '${process.env.PV_FILE}'` : `curl -sfL -A '${AGENT}' '${url}' | bzip2 -dc`;
  console.log(`  reading ${process.env.PV_FILE ?? url} (takes a while)`);
  const child = spawn("bash", ["-o", "pipefail", "-c", `${source} | LC_ALL=C grep '^en\\.wikipedia '`]);
  const days = {};
  for await (const line of createInterface({ input: child.stdout })) {
    // "en.wikipedia Red_fox 20408 desktop 123456 A1B2…": wiki, title, page id, how it was read, the month's total,
    // and each day's views (a letter for the day, A = the 1st, then the count).
    const parts = line.split(" ");
    if (!wanted.has(parts[1])) continue;
    const perDay = (days[parts[1]] ??= Array.from({ length: 31 }, () => 0));
    for (const [, day, n] of (parts[5] ?? "").matchAll(/([A-Z[\\\]^_])(\d+)/g)) perDay[day.charCodeAt(0) - 65] += Number(n);
  }
  const [y, m] = month.split("-").map(Number);
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const out = {};
  for (const [title, perDay] of Object.entries(days))
    out[title] = perDay.slice(0, daysInMonth).sort((a, b) => a - b)[Math.floor(daysInMonth / 2)];
  const code = await new Promise((resolve) => (child.exitCode != null ? resolve(child.exitCode) : child.on("close", resolve)));
  if (code !== 0) throw new Error(`Couldn't read the page views file (exit ${code})`);
  console.log(`  ${Object.keys(out).length} of ${wanted.size} articles read`);
  return out;
});
// Lists' titles the month's file was read without (added to FAMOUS and the like since): each one's median day from
// the per-article API, saved into the cache.
{
  const listed = [...new Set([...Object.keys(DOMESTIC), ...Object.values(FAMOUS), ...Object.values(NICKNAMES)])].map((t) =>
    t.replace(/ /g, "_"),
  );
  const missing = listed.filter((t) => !(t in views) && byTitle.has(t.replace(/_/g, " ")));
  for (const t of missing) {
    const [y, m] = month.split("-");
    const end = new Date(Date.UTC(Number(y), Number(m), 0)).getUTCDate();
    const url = `https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/en.wikipedia/all-access/user/${encodeURIComponent(t)}/daily/${y}${m}01/${y}${m}${end}`;
    const res = await fetch(url, { headers: { "User-Agent": AGENT } });
    const days = res.ok ? ((await res.json()).items ?? []).map((x) => x.views) : [];
    while (days.length < end) days.push(0);
    views[t] = days.sort((a, b) => a - b)[Math.floor(end / 2)];
    console.log(`  views for ${t}: ${views[t]}`);
  }
  if (missing.length) fs.writeFileSync(path.join(CACHE, `views-median-${month}.json`), JSON.stringify(views));
}
const viewsOfTitle = (title) => views[title.replace(/ /g, "_")] ?? 0;
const viewsOf = (id) => (animals.has(id) ? viewsOfTitle(animals.get(id).title) : 0);
const read = (id) => animals.has(id) && animals.get(id).title.replace(/ /g, "_") in views;

// ── 3. Animal groups ───────────────────────────────────────────────────
console.log("Categories…");
const titled = (...titles) => new Set(titles.map(idOf).filter(Boolean));
const g = (name) => group[name];
const dino = minus(g("Dinosauria"), g("Aves"), titled("Bird"));
// Wikidata marks few fossil animals as such (Titanoboa, Scutosaurus and Megaladapis aren't), but their Wikipedia
// articles are filed under "Fossil taxa described in 1894" or "Prehistoric … genera". Animals that died out in modern
// times (Dodo, Thylacine) aren't prehistoric. Each article's matching categories, fetched 50 at a time and saved.
const wikiCatsFile = path.join(CACHE, "fossil-categories.json");
const wikiCats = fs.existsSync(wikiCatsFile) ? JSON.parse(fs.readFileSync(wikiCatsFile, "utf8")) : {};
const FOSSIL_CATEGORY = /^(Fossil taxa described in|Prehistoric )|extinctions since 1500|^Extinct .* since/;
const needCats = [...taxa]
  .filter(read)
  .map((id) => animals.get(id).title)
  .filter((t) => !(t in wikiCats));
if (needCats.length) console.log(`  Wikipedia categories for ${needCats.length} articles…`);
const batches = Array.from({ length: Math.ceil(needCats.length / 50) }, (_, i) => needCats.slice(i * 50, i * 50 + 50));
let batchesDone = 0;
await Promise.all(
  Array.from({ length: 4 }, async () => {
    for (let batch; (batch = batches.shift());) {
      let params = { action: "query", prop: "categories", cllimit: "max", clshow: "!hidden", titles: batch.join("|") };
      const found = Object.fromEntries(batch.map((t) => [t, []]));
      for (;;) {
        const data = await wikipedia(params);
        const original = new Map((data.query?.normalized ?? []).map((n) => [n.to, n.from]));
        for (const p of data.query?.pages ?? []) {
          const key = original.get(p.title) ?? p.title;
          for (const cat of p.categories ?? []) if (FOSSIL_CATEGORY.test(cat.title.slice(9))) found[key]?.push(cat.title.slice(9));
        }
        if (!data.continue) break;
        params = { ...params, ...data.continue };
      }
      Object.assign(wikiCats, found);
      if (++batchesDone % 100 === 0 || !batches.length) {
        fs.writeFileSync(wikiCatsFile, JSON.stringify(wikiCats));
        console.log(`  ${Object.keys(wikiCats).length} articles' categories saved`);
      }
    }
  }),
);
fs.writeFileSync(wikiCatsFile, JSON.stringify(wikiCats));
const modern = (cats) => cats.some((c) => /since 1500|^Extinct .* since/.test(c));
const fossilArticles = new Set(
  [...taxa].filter((id) => {
    const cats = wikiCats[animals.get(id).title] ?? [];
    return cats.some((c) => /^(Fossil taxa described in|Prehistoric )/.test(c)) && !modern(cats) && !statusOf.get("Q237350")?.has(id);
  }),
);
console.log(`  ${fossilArticles.size} prehistoric animals by their Wikipedia categories`);
const prehistoricish = union(
  fossils,
  fossilArticles,
  dino,
  g("Pterosauria"),
  g("Ichthyosauria"),
  g("Plesiosauria"),
  minus(g("Homo"), titled(...HUMAN)),
);
// Anything with an IUCN status is alive or died out in modern times (fossils never get one), and so is a group with
// one below it (Plover, a living group Wikidata files as a fossil taxon). Not dinosaurs, which have birds below them.
// And a few more by hand.
const withStatus = union(...statusOf.values());
const livingBelow = new Set();
{
  const stack = [...withStatus];
  while (stack.length)
    for (const p of parentsOf.get(stack.pop()) ?? [])
      if (!livingBelow.has(p)) {
        livingBelow.add(p);
        stack.push(p);
      }
}
const pre = minus(
  prehistoricish,
  withStatus,
  minus(livingBelow, dino, g("Pterosauria"), g("Ichthyosauria"), g("Plesiosauria"), g("Homo")),
  titled(...NOT_PREHISTORIC),
);
const live = (s) => minus(s, pre);
const members = new Map();
const categories = []; // { id, title, kind, ...extra }
// A title is a Latin name when it's this animal's own Latin name (Echidna is a moray eel genus, but the echidnas' is
// Tachyglossidae), unless it's a genus whose name is also an English word (Alligator, Lynx: in ENABLE, the
// public-domain word list Dibs uses), and not one only scientists use.
const englishWords = new Set(
  fs
    .readFileSync(await download("enable1.txt", "https://raw.githubusercontent.com/dolph/dictionary/master/enable1.txt"), "utf8")
    .split(/\r?\n/),
);
const LATIN_ONLY_GENERA = new Set([
  "homo",
  "pan",
  "bos",
  "anas",
  "passer",
  "gyps",
  "accipiter",
  "hyaena",
  "conus",
  "scarabaeus",
  "culex",
  "aedes",
  "cimex",
  "echinococcus",
  "ascaris",
  "bombyx",
  "nereis",
  "obelia",
  "lepidotes",
  "symbion",
  "zyzzyva",
  "limulus",
  "danio",
  "equus",
  "sus",
  "ovis",
  "capra",
  "felis",
  "canis",
  "vulpes",
  "ursus",
  "panthera",
]);
const isEnglish = (id) => {
  const a = animals.get(id);
  const t = stripNote(a.title).toLowerCase();
  if (a.kind !== "taxon" || !latinNames.has(t)) return true;
  if (LATIN_ONLY_GENERA.has(t)) return false;
  if (!ownLatin.get(id)?.has(t)) return true;
  return a.rank === "genus" && englishWords.has(t) && !LATIN_ONLY_GENERA.has(t);
};
const c = {
  g,
  live,
  pre,
  dino,
  snake: union(g("Ophidia"), g("Serpentes")),
  everything: new Set([...taxa].filter(read)),
  tooWide: TOO_WIDE,
  titled,
  below: (...titles) => below(titled(...titles)),
  cat: (id) => members.get(id),
  status: (code) => inter(statusOf.get(code) ?? new Set(), taxa),
  name: (id) => stripNote(animals.get(id).title),
  isEnglish,
};
const prehistoric = new Set();
// A living group category's own group (Rodentia for Rodent), which isn't an answer to it: "Rodent" doesn't name a
// rodent. Only for a category that's one group: one made of several counts each (Owl is a Bird of prey). A prehistoric
// one's groups are its members' (Pterosaur is a Prehistoric reptile), so it has only its CATEGORY_WORDS.
const ownGroups = new Map();
for (const [id, title, rule, opts] of GROUP_CATEGORIES) {
  const used = new Set();
  const s = rule({ ...c, g: (name) => (used.add(GROUPS[name]), g(name)) });
  members.set(id, s);
  const taken = inter(used, s);
  const one = !opts?.prehistoric && !OWN_COUNTS.has(id) && taken.size === 1;
  ownGroups.set(id, union(one ? taken : new Set(), titled(...(CATEGORY_WORDS[id] ?? []))));
  categories.push({ id, title, kind: opts?.prehistoric ? "prehistoric" : "group" });
  if (opts?.prehistoric) prehistoric.add(id);
}
const livingGroups = GROUP_CATEGORIES.map(([id]) => id).filter((id) => !prehistoric.has(id));

// Pets and farm animals join every living category holding nearly all of their group.
for (const [title, groupName] of Object.entries(DOMESTIC)) {
  const id = idOf(title);
  if (!id) continue;
  if (!animals.has(id)) add(id, title, "domestic");
  const gs = live(g(groupName));
  for (const cat of livingGroups) if (inter(gs, members.get(cat)).size >= DOMESTIC_SHARE * gs.size) members.get(cat).add(id);
}
const domestic = titled(...Object.keys(DOMESTIC));

// Group words (Eagle, Seal, Crab): a word fits a category when 80%+ of the animals named "… <word>" are in it, or
// 80%+ of their page views.
const named = [...taxa].filter((id) => viewsOf(id) >= KEEP).map((id) => [id, stripNote(animals.get(id).title).toLowerCase()]);
const words = new Map(commonNames.filter(([, title]) => !NOT_ANIMALS.includes(title)).map(([t, title]) => [title, t]));
for (const title of Object.values(FAMOUS)) if (idOf(title)) words.set(title, idOf(title));
const groupWords = new Map(); // id → member ids
// A word already in some groups can join more (Salmon is a Fish, and a Salmon or trout too).
for (const [w, id] of words) {
  if (domestic.has(id)) continue;
  const base = stripNote(w).toLowerCase();
  const sing = base.endsWith("s") && !base.endsWith("ss") ? base.slice(0, -1) : base;
  const pattern = new RegExp(`(^|[ -])${sing.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}s?$`);
  const mem = named.filter(([m, n]) => m !== id && pattern.test(n)).map(([m]) => m);
  if (mem.length < 3) continue;
  let joined = false;
  for (const cat of livingGroups) {
    const s = members.get(cat);
    // By count or by page views, so a few odd namesakes (the horse mackerels, which are jacks) don't keep the word out.
    const share = (weight) => mem.filter((m) => s.has(m)).reduce((t, m) => t + weight(m), 0) / mem.reduce((t, m) => t + weight(m), 0);
    if (!s.has(id) && (share(() => 1) >= GROUP_WORD_SHARE || share(viewsOf) >= GROUP_WORD_SHARE)) {
      s.add(id);
      joined = true;
    }
  }
  if (joined) {
    if (!animals.has(id)) add(id, w, "group");
    groupWords.set(id, mem);
  }
}
for (const [w, groupName] of Object.entries(WORDMAP)) {
  const id = idOf(w);
  if (!id) continue;
  if (!animals.has(id)) add(id, w, "group");
  const gs = live(g(groupName));
  for (const cat of livingGroups) if (inter(gs, members.get(cat)).size >= DOMESTIC_SHARE * gs.size) members.get(cat).add(id);
}
console.log(`  ${groupWords.size} group words`);

// A Latin group people know by a word (Batomorphi, "ray"; Columbidae, "pigeon") is read as much as its best-known
// animal at least: its Latin article is little read, but the word shouldn't score more than a stingray.
for (const title of new Set([...Object.keys(SHOWN), ...Object.values(FAMOUS)])) {
  const id = idOf(title);
  const a = animals.get(id);
  if (!a?.sci || !a.rank || ["species", "subspecies"].includes(a.rank) || stripNote(a.title).toLowerCase() !== a.sci.toLowerCase())
    continue;
  const best = Math.max(0, ...[...below([id])].filter((m) => m !== id && !pre.has(m)).map(viewsOf));
  if (best > viewsOf(id)) {
    if (process.env.SHOW_GROUP_VIEWS) console.log(`  ${title}: ${viewsOf(id)} → ${best}`);
    views[a.title.replace(/ /g, "_")] = best;
  }
}

// ── 4. Breeds ──────────────────────────────────────────────────────────
const breedOf = new Map(); // breed id → the animal it counts as
for (const [t, kind, title] of breedRows) {
  if (animals.has(t)) continue; // A breed that's also a taxon (rare) stays a taxon.
  const species = BREEDS[kind].map(idOf).find(Boolean);
  add(t, title, "breed").breedKind = kind;
  if (species) breedOf.set(t, species);
}
for (const [id, title, kind] of BREED_CATEGORIES) {
  members.set(
    id,
    new Set(
      [...animals.values()]
        .filter((a) => a.kind === "breed" && kind.split(" ").includes(a.breedKind) && !NOT_BREEDS.has(a.title))
        .map((a) => a.id),
    ),
  );
  categories.push({ id, title, kind: "breed" });
}

// ── 5. Conservation and traits ─────────────────────────────────────────
console.log("Traits…");
// Latin name → the most read animal with it.
const bySci = new Map();
for (const id of taxa) {
  const sci = animals.get(id).sci?.toLowerCase();
  if (sci && (!bySci.has(sci) || viewsOf(id) > viewsOf(bySci.get(sci)))) bySci.set(sci, id);
}
const match = (rows, key) => new Map(rows.map((r) => [bySci.get(r[key]?.toLowerCase()), r]).filter(([id]) => id));
// EltonTraits 1.0 (Wilman et al. 2014, CC0) and PanTHERIA (Jones et al. 2009).
c.elton = {
  bird: match(readTable(await download("elton-birds.txt", "https://ndownloader.figshare.com/files/5631081")), "Scientific"),
  mammal: match(readTable(await download("elton-mammals.txt", "https://ndownloader.figshare.com/files/5631084")), "Scientific"),
};
c.pantheria = match(
  readTable(await download("pantheria.txt", "https://esapubs.org/archive/ecol/E090/184/PanTHERIA_1-0_WR05_Aug2008.txt")),
  "MSW05_Binomial",
);
const avonetFile = path.join(ELEDATA, "TraitData/AVONET1_BirdLife.csv");
if (!fs.existsSync(avonetFile)) throw new Error(`AVONET not found at ${avonetFile}: set ELEDATA (see the top of this file)`);
c.avonet = match(readTable(avonetFile, ","), "Species1");
console.log(`  matched: ${c.elton.bird.size} birds, ${c.elton.mammal.size} + ${c.pantheria.size} mammals, AVONET ${c.avonet.size}`);
// Prehistoric animals are never answers here, though the trait data has some (Haast's eagle in AVONET).
for (const [id, title, kind, rule] of TRAIT_CATEGORIES) {
  members.set(id, live(rule(c)));
  categories.push({ id, title, kind });
}
// The trait data is patchy and sometimes wrong for famous animals (blue whale as insect-eating): fixed by hand.
for (const [id, { add = [], groups = [], remove = [] }] of Object.entries(TRAIT_FIXES)) {
  const s = members.get(id);
  if (!s) throw new Error(`TRAIT_FIXES: no category ${id}`);
  // `groups`: every living member of a taxon (queries.mjs GROUPS), for a whole group the data gets wrong.
  for (const name of groups) {
    if (!g(name)) throw new Error(`TRAIT_FIXES: no group ${name}`);
    for (const m of live(g(name))) s.add(m);
  }
  for (const t of [...add, ...remove]) if (!idOf(t)) throw new Error(`TRAIT_FIXES: no animal titled ${t}`);
  for (const t of add) {
    if (pre.has(idOf(t))) throw new Error(`TRAIT_FIXES: ${t} is prehistoric, so never a ${id} answer`);
    s.add(idOf(t));
  }
  for (const t of remove) s.delete(idOf(t));
}

// ── 6. Places ──────────────────────────────────────────────────────────
// Categories already in the game stay, retired, once they fall below the bar: saved games and Daily lineups use them.
const previous = fs.existsSync(path.join(OUT, "categories.json"))
  ? new Map(JSON.parse(fs.readFileSync(path.join(OUT, "categories.json"), "utf8")).categories.map((cat) => [cat.id, cat]))
  : new Map();
console.log("Places…");
// GBIF's countries (ISO code and name), and BirdLife's country names mapped onto them.
const countries = await cached("gbif-countries.json", async () =>
  (await (await fetch("https://api.gbif.org/v1/enumeration/country", { headers: { "User-Agent": AGENT } })).json()).map((x) => ({
    iso2: x.iso2,
    title: x.title,
  })),
);
const countryName = new Map(countries.map((x) => [x.iso2, x.title]));
const isoOf = new Map(countries.map((x) => [x.title, x.iso2]));
const BIRDLIFE_NAMES = {
  "Czech Republic": "CZ",
  Russia: "RU",
  "United Kingdom": "GB",
  Iran: "IR",
  "United Republic of Tanzania": "TZ",
  Swaziland: "SZ",
  Turkey: "TR",
  Vietnam: "VN",
  "Democratic Republic of the Congo": "CD",
  "Guinea Bissau": "GW",
  Laos: "LA",
  "Republic of Congo": "CG",
  "Ivory Coast": "CI",
  Bolivia: "BO",
  Venezuela: "VE",
  "Republic of Serbia": "RS",
  Macedonia: "MK",
  Syria: "SY",
  Moldova: "MD",
  "North Korea": "KP",
  "South Korea": "KR",
  "Cape Verde": "CV",
  Brunei: "BN",
  "The Bahamas": "BS",
  "Federated States of Micronesia": "FM",
  "Falkland Islands": "FK",
  Taiwan: "TW",
};
// Birds: their BirdLife range maps, as countries (the maps are grid cells; a table says which countries each cell is in).
const birdRanges = await cached("birdlife-countries.json", async () => {
  const lines = (file) => createInterface({ input: fs.createReadStream(path.join(ELEDATA, "SpatialData", file)) });
  const cellCountries = new Map();
  for await (const line of lines("CountryBehrmannMeterGrid_WGS84_land.csv")) {
    const [, country, cell] = line.split(",").map((v) => v.replace(/^"|"$/g, ""));
    if (cell !== "WorldID") (cellCountries.get(cell) ?? cellCountries.set(cell, new Set()).get(cell)).add(country);
  }
  const out = {};
  for await (const line of lines("AllSpeciesBirdLifeMaps2019.csv")) {
    const [, , species, cell] = line.split(",").map((v) => v.replace(/^"|"$/g, ""));
    for (const country of cellCountries.get(cell) ?? []) (out[species] ??= new Set()).add(country);
  }
  return Object.fromEntries(Object.entries(out).map(([s, cs]) => [s, [...cs].sort()]));
});
const place = new Map(); // ISO code → animal ids
const placeAdd = (iso, id) => (place.get(iso) ?? place.set(iso, new Set()).get(iso)).add(id);
const birdsMapped = new Set();
// Pacific seabirds whose maps wrap the wrong way round the world (Laysan albatross in Finland, Short-tailed in Cuba).
const BROKEN_BIRD_MAPS = new Set([
  "Phoebastria albatrus",
  "Phoebastria immutabilis",
  "Phoebastria nigripes",
  "Puffinus nativitatis",
  "Pterodroma leucoptera",
  "Pterodroma nigripennis",
  "Pterodroma pycrofti",
]);
// Seabird maps are coarse at the coast, so a cell can reach a landlocked country (Ethiopia for a booby off Eritrea):
// those countries are dropped. A map reaching 3 or more is wrapped the wrong way round the world, and skipped.
const SEABIRD =
  /^(Diomedea|Thalassarche|Phoebastria|Phoebetria|Pterodroma|Puffinus|Ardenna|Procellaria|Oceanites|Hydrobates|Fregetta|Pelecanoides|Macronectes|Fulmarus|Pachyptila|Halobaena|Bulweria|Calonectris|Pagodroma|Thalassoica|Daption|Pseudobulweria|Oceanodroma|Garrodia|Pelagodroma|Spheniscus|Eudyptes|Pygoscelis|Aptenodytes|Megadyptes|Eudyptula|Fregata|Sula|Morus|Papasula|Phaethon|Stercorarius|Alca|Uria|Fratercula|Cepphus|Synthliboramphus|Aethia|Ptychoramphus|Cerorhinca|Brachyramphus|Alle) /;
const LANDLOCKED = new Set(
  "Afghanistan|Andorra|Armenia|Austria|Azerbaijan|Belarus|Bhutan|Bolivia|Botswana|Burkina Faso|Burundi|Central African Republic|Chad|Czech Republic|Ethiopia|Hungary|Kazakhstan|Kosovo|Kyrgyzstan|Laos|Lesotho|Liechtenstein|Luxembourg|Macedonia|Malawi|Mali|Moldova|Mongolia|Nepal|Niger|North Macedonia|Paraguay|Rwanda|San Marino|Serbia|Slovakia|South Sudan|Swaziland|Eswatini|Switzerland|Tajikistan|Turkmenistan|Uganda|Uzbekistan|Vatican|Zambia|Zimbabwe".split(
    "|",
  ),
);
// Southern Ocean birds have "Norway" for Bouvet Island; they aren't birds of Norway itself.
const NORTH_ATLANTIC = new Set(["Sweden", "Finland", "Denmark", "United Kingdom", "Iceland", "Faroe Islands", "Russia"]);
// Birds of the islands on the 180° line: some maps wrap the wrong way round the world too, as a band through Bolivia,
// Namibia and Madagascar (the Silktail, Fiji's). For those, only the islands count, and other countries where people
// have seen it (5+ GBIF sightings).
const DATELINE = new Set([
  "Fiji",
  "Tonga",
  "Samoa",
  "American Samoa",
  "Wallis and Futuna",
  "Tuvalu",
  "Niue",
  "Tokelau",
  "Kiribati",
  "Marshall Islands",
]);
const seenIn = (id, iso) => {
  const n = sightings[id]?.[iso] ?? 0;
  return n >= 50 && n >= 0.02 * Object.values(sightings[id] ?? {}).reduce((a, b) => a + b, 0);
};
const OVERSEAS = [
  ["France", "FR"],
  ["Netherlands", "NL"],
];
const EUROPE = new Set(
  "Aland|Albania|Andorra|Austria|Belarus|Belgium|Bosnia and Herzegovina|Bulgaria|Croatia|Czech Republic|Denmark|Estonia|Finland|France|Germany|Gibraltar|Greece|Guernsey|Hungary|Ireland|Isle of Man|Italy|Jersey|Kosovo|Latvia|Liechtenstein|Lithuania|Luxembourg|Macedonia|Moldova|Monaco|Montenegro|Netherlands|Norway|Poland|Portugal|Republic of Serbia|Romania|Russia|San Marino|Slovakia|Slovenia|Spain|Sweden|Switzerland|Ukraine|United Kingdom|Vatican".split(
    "|",
  ),
);
const wrapped = (names) =>
  names.some((n) => DATELINE.has(n)) &&
  names.includes("Bolivia") &&
  names.some((n) => ["Zambia", "Zimbabwe", "Malawi", "Namibia"].includes(n));
const gbifFile = path.join(CACHE, "gbif.json");
const sightings = fs.existsSync(gbifFile) ? JSON.parse(fs.readFileSync(gbifFile, "utf8")) : {};
for (const [species, all] of Object.entries(birdRanges)) {
  const id = bySci.get(species.toLowerCase());
  if (!id || BROKEN_BIRD_MAPS.has(species)) continue;
  let names = all;
  if (wrapped(names)) {
    const seen = sightings[id] ?? {};
    names = names.filter((n) => DATELINE.has(n) || (seen[BIRDLIFE_NAMES[n] ?? isoOf.get(n)] ?? 0) >= 5);
    if (process.env.SHOW_WRAPPED) console.log(`  wrapped: ${species} ${all.length} -> ${names.join(", ")}`);
  }
  if (SEABIRD.test(species)) {
    if (names.filter((n) => LANDLOCKED.has(n)).length >= 3) continue;
    names = names.filter((n) => !LANDLOCKED.has(n));
  }
  if (!names.some((n) => NORTH_ATLANTIC.has(n))) names = names.filter((n) => n !== "Norway");
  // BirdLife's France and Netherlands take in their lands overseas (French Guiana, Réunion, Bonaire): a bird counts for
  // them only if it's in Europe too, or people often see it there (50+ GBIF sightings and 2%+ of its own, GBIF counting
  // those lands apart; a few escaped macaws don't count).
  for (const [n, iso] of OVERSEAS)
    if (names.includes(n) && !names.some((m) => EUROPE.has(m) && !OVERSEAS.some(([o]) => o === m)) && !seenIn(id, iso))
      names = names.filter((m) => m !== n);
  for (const n of names) {
    const iso = BIRDLIFE_NAMES[n] ?? isoOf.get(n);
    if (iso) {
      placeAdd(iso, id);
      birdsMapped.add(id);
    }
  }
}

// Everything else: GBIF sightings (people's observations, not museum specimens) by country. A country counts if it's
// the animal's main one, has 500+ sightings, or 50+ that are 2%+ of all (which drops zoo animals).
const gbifUrl = (key) =>
  `https://api.gbif.org/v1/occurrence/search?taxonKey=${key}&basisOfRecord=HUMAN_OBSERVATION&basisOfRecord=MACHINE_OBSERVATION&occurrenceStatus=PRESENT&limit=0&facet=country&facetLimit=300`;
async function gbif(url) {
  for (let attempt = 0; attempt < 10; attempt++) {
    const res = await fetch(url, { headers: { "User-Agent": AGENT } }).catch(() => null);
    if (res?.ok) return res.json();
    const wait = Number(res?.headers.get("retry-after")) || Math.min(120, 5 * 2 ** attempt);
    if (res?.status === 429) console.log(`  GBIF throttled; waiting ${wait}s`);
    await sleep(wait * 1000);
  }
  throw new Error(`GBIF failed: ${url}`);
}
const facet = (data) => Object.fromEntries((data.facets?.[0]?.counts ?? []).map((x) => [x.name, x.count]));
const saveSightings = () => {
  fs.writeFileSync(`${gbifFile}.tmp`, JSON.stringify(sightings));
  fs.renameSync(`${gbifFile}.tmp`, gbifFile);
};
async function pool(list, work) {
  let next = 0;
  let done = 0;
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      while (next < list.length) {
        await work(list[next++]);
        if (++done % 100 === 0) {
          saveSightings();
          console.log(`  ${done} of ${list.length}`);
        }
        await sleep(200);
      }
    }),
  );
  saveSightings();
}
// Each country's list of every species seen there, which covers far more animals in far fewer requests than asking
// per animal. A list stops at 11,000 species, so a group with more is split into the groups one rank down. Birds are
// skipped once split off, since their places come from BirdLife.
const byCountryFile = path.join(CACHE, "gbif-by-country.json");
const byCountry = fs.existsSync(byCountryFile) ? JSON.parse(fs.readFileSync(byCountryFile, "utf8")) : {};
const OCCURRENCES =
  "https://api.gbif.org/v1/occurrence/search?basisOfRecord=HUMAN_OBSERVATION&basisOfRecord=MACHINE_OBSERVATION&occurrenceStatus=PRESENT&limit=0&facetMincount=1";
const RANK_BELOW = {
  kingdom: ["phylum", "phylumKey"],
  phylum: ["class", "classKey"],
  class: ["order", "orderKey"],
  order: ["family", "familyKey"],
  family: ["genus", "genusKey"],
};
const GBIF_ANIMALIA = 1;
const GBIF_AVES = "212";
async function speciesIn(iso, key, rank, out) {
  const list = [];
  for (let offset = 0; offset <= 10000; offset += 1000) {
    const url = `${OCCURRENCES}&country=${iso}&taxonKey=${key}&facet=speciesKey&facetLimit=1000&facetOffset=${offset}`;
    const counts = (await gbif(url)).facets?.[0]?.counts ?? [];
    list.push(...counts);
    if (counts.length < 1000) break;
  }
  for (const x of list) out[x.name] = x.count;
  if (list.length < 11000 || !RANK_BELOW[rank]) return;
  const [below, field] = RANK_BELOW[rank];
  const groups = facet(await gbif(`${OCCURRENCES}&country=${iso}&taxonKey=${key}&facet=${field}&facetLimit=1000`));
  for (const child of Object.keys(groups)) if (child !== GBIF_AVES) await speciesIn(iso, child, below, out);
}
if (FETCH_GBIF) {
  const todo = countries.map((x) => x.iso2).filter((iso) => !(iso in byCountry));
  console.log(`  GBIF: ${todo.length} countries to fetch (${Object.keys(byCountry).length} cached)`);
  let next = 0;
  await Promise.all(
    Array.from({ length: 3 }, async () => {
      while (next < todo.length) {
        const iso = todo[next++];
        const out = {};
        await speciesIn(iso, GBIF_ANIMALIA, "kingdom", out);
        byCountry[iso] = out;
        fs.writeFileSync(`${byCountryFile}.tmp`, JSON.stringify(byCountry));
        fs.renameSync(`${byCountryFile}.tmp`, byCountryFile);
        console.log(`  ${iso}: ${Object.keys(out).length} species (${Object.keys(byCountry).length} of ${countries.length})`);
      }
    }),
  );
}
// Animals whose GBIF id is a species take their countries from those lists (or their own lookup, if that found more).
{
  const idsOf = new Map();
  for (const [id, key] of gbifId) (idsOf.get(key) ?? idsOf.set(key, []).get(key)).push(id);
  const found = {};
  for (const [iso, counts] of Object.entries(byCountry))
    for (const [key, n] of Object.entries(counts)) for (const id of idsOf.get(key) ?? []) (found[id] ??= {})[iso] = n;
  const total = (x) => Object.values(x ?? {}).reduce((a, b) => a + b, 0);
  for (const [id, counts] of Object.entries(found)) if (total(counts) >= total(sightings[id])) sightings[id] = counts;
}
// A lookup whose taxon key GBIF didn't take comes back with every animal's sightings (a billion in the US). Those
// say nothing about the animal: they're dropped, and looked up again by Latin name below.
const ALL_ANIMALS = 5e8;
const everywhere = (counts) => Object.values(counts ?? {}).reduce((a, b) => a + b, 0) >= ALL_ANIMALS;
const bogus = new Set(Object.keys(sightings).filter((id) => everywhere(sightings[id])));
for (const id of bogus) delete sightings[id];
if (bogus.size) console.log(`  GBIF: ${bogus.size} lookups were every animal's sightings; dropped`);
if (FETCH_GBIF) {
  // Animals not in the lists (genera, subspecies, out-of-date ids), one at a time if read 5+ times a day.
  const todo = [...gbifId].filter(
    ([id]) => !(id in sightings) && viewsOf(id) >= 5 && !(g("Aves").has(id) && birdsMapped.has(id)) && !pre.has(id),
  );
  console.log(`  GBIF: ${todo.length} animals to fetch (${Object.keys(sightings).length} cached)`);
  await pool(todo, async ([id, key]) => {
    const counts = facet(await gbif(gbifUrl(key)));
    if (everywhere(counts)) bogus.add(id);
    else sightings[id] = counts;
  });
  // Famous animals with almost no sightings probably have a stale GBIF id in Wikidata: look them up by Latin name.
  const triedFile = path.join(CACHE, "gbif-rematched.json");
  const tried = new Set(fs.existsSync(triedFile) ? JSON.parse(fs.readFileSync(triedFile, "utf8")) : []);
  const stale = [
    ...Object.keys(sightings).filter(
      (id) => !tried.has(id) && viewsOf(id) >= 50 && animals.get(id)?.sci && Object.values(sightings[id]).reduce((a, b) => a + b, 0) < 50,
    ),
    ...[...bogus].filter((id) => !(id in sightings) && animals.get(id)?.sci && !pre.has(id)),
  ];
  console.log(`  GBIF: rematching ${stale.length} by Latin name`);
  await pool(stale, async (id) => {
    tried.add(id);
    const m = await gbif(
      `https://api.gbif.org/v1/species/match?${new URLSearchParams({ name: animals.get(id).sci, kingdom: "Animalia" })}`,
    );
    const key = m.acceptedUsageKey ?? m.usageKey;
    if (!key) return;
    // GBIF sometimes fails on one animal for good; skip it (it's tried again next build).
    const data = await gbif(gbifUrl(key)).catch(() => null);
    if (!data) return tried.delete(id);
    const counts = facet(data);
    const total = (x) => Object.values(x ?? {}).reduce((a, b) => a + b, 0);
    if (!everywhere(counts) && total(counts) > total(sightings[id])) sightings[id] = counts;
  });
  fs.writeFileSync(triedFile, JSON.stringify([...tried]));
}
// Human sightings (GBIF has thousands, oddly from Colombia and Germany) say nothing about the groups above them.
{
  const human = sightings[idOf("Homo sapiens")] ?? {};
  for (const id of titled("Primate", "Hominidae", "Homininae", "Hominini", "Homo")) {
    if (!sightings[id]) continue;
    for (const [iso, n] of Object.entries(human)) if (sightings[id][iso]) sightings[id][iso] = Math.max(0, sightings[id][iso] - n);
  }
}
const noPlaces = titled(...NO_PLACES);
const continentsOf = new Map();
for (const [iso, name] of continentRows) (continentsOf.get(iso) ?? continentsOf.set(iso, new Set()).get(iso)).add(name);
const sameContinent = (a, b) => [...(continentsOf.get(a) ?? [])].some((x) => continentsOf.get(b)?.has(x));
for (const [id, counts] of Object.entries(sightings)) {
  if (!animals.has(id) || noPlaces.has(id) || pre.has(id) || (members.get("bird").has(id) && birdsMapped.has(id))) continue;
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  if (!total) continue;
  const top = Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0];
  for (const [iso, n] of Object.entries(counts))
    if (iso === top || n >= 500 || (n >= 50 && n / total >= 0.02 && sameContinent(iso, top))) placeAdd(iso, id);
}
for (const [iso, titles] of Object.entries(EXTRA_PLACES)) {
  const ids = titled(...titles);
  if (ids.size < titles.length) throw new Error(`EXTRA_PLACES: no animal titled ${titles.filter((t) => !idOf(t)).join(", ")}`);
  for (const id of ids) placeAdd(iso, id);
}
const keptEverywhere = titled(...EVERYWHERE);
if (keptEverywhere.size < EVERYWHERE.length)
  throw new Error(`EVERYWHERE: no animal titled ${EVERYWHERE.filter((t) => !idOf(t)).join(", ")}`);
for (const [title, isos] of Object.entries(NOT_PLACES)) for (const iso of isos) place.get(iso)?.delete(idOf(title));
// A group GBIF has no sightings for (Cicada, Baleen whale, Galápagos tortoise) lives wherever its members do.
{
  const seen = (id) => Object.values(sightings[id] ?? {}).some((n) => n > 0);
  // Only groups that are answers somewhere: not clades too wide to name (Amniote, Diapsid).
  const answer = union(...members.values());
  const placesOf = new Map();
  for (const [iso, ids] of place) for (const id of ids) (placesOf.get(id) ?? placesOf.set(id, []).get(id)).push(iso);
  for (const id of taxa) {
    if (!answer.has(id) || seen(id) || noPlaces.has(id) || pre.has(id) || !read(id)) continue;
    for (const m of below([id])) for (const iso of placesOf.get(m) ?? []) placeAdd(iso, id);
  }
}
// Group words also live wherever their members do (Kangaroo is an animal of Australia, Seal of Antarctica). Members are the animals named "… <word>" in all of the word's living groups, so a flying fox (a
// bat) doesn't make Fox an animal of the Philippines, nor the woodlouse Armadillo (crustacean) the mammal European.
const where = new Map();
for (const [iso, ids] of place) for (const id of ids) (where.get(id) ?? where.set(id, new Set()).get(id)).add(iso);
const wordsFor = new Map(); // id → the words for it ("Pinniped": seal, pinniped)
for (const [w, id] of words) (wordsFor.get(id) ?? wordsFor.set(id, new Set()).get(id)).add(stripNote(w).toLowerCase());
for (const [typed, title] of Object.entries(FAMOUS))
  if (idOf(title)) (wordsFor.get(idOf(title)) ?? wordsFor.set(idOf(title), new Set()).get(idOf(title))).add(typed);
// A species takes places only from its own subspecies (Lion from the Asiatic lion): American bison, the "buffalo",
// isn't an animal of Kenya for its African buffalo. Its word counts as the look-alikes instead (see also, below).
const SPECIES_OR_BELOW = new Set(["species", "subspecies", "variety", "form"]);
const GENUS_OR_BELOW = new Set(["genus", "subgenus", "species", "subspecies", "variety", "form"]);
// A group with an English title and no common-name item (Plover, Tern: subfamilies whose species Wikidata files under
// genera, not under them) is its own word, for places only: its traits still come from the species below it.
const ownWord = new Set();
for (const id of taxa) {
  const a = animals.get(id);
  if (wordsFor.has(id) || !a.rank || GENUS_OR_BELOW.has(a.rank) || TOO_BROAD_RANKS.includes(a.rank) || !isEnglish(id)) continue;
  wordsFor.set(id, new Set([stripNote(a.title).toLowerCase()]));
  ownWord.add(id);
}
const notKin = titled(...NOT_KIN);
if (notKin.size < NOT_KIN.length) throw new Error(`NOT_KIN: no animal titled ${NOT_KIN.filter((t) => !idOf(t)).join(", ")}`);
const lookalikes = new Map(); // word → ids of other species it could mean (robin → American robin)
const extinctNow = statusOf.get("Q237350") ?? new Set();
const kin = new Map(); // group id → the species named by its word (Gorilla → Western gorilla, Eastern gorilla)
for (const [id, ws] of wordsFor) {
  if (noPlaces.has(id) || domestic.has(id) || pre.has(id)) continue;
  const sci = animals.get(id)?.sci?.toLowerCase();
  const species = SPECIES_OR_BELOW.has(animals.get(id)?.rank);
  if (species && !sci) continue;
  const cats = livingGroups.filter((cat) => members.get(cat).has(id));
  if (!cats.length) continue;
  // A title word takes a country two of its species share, not one stray (a vagrant auk in Austria).
  const tally = new Map();
  for (const base of ws) {
    const sing = base.endsWith("s") && !base.endsWith("ss") ? base.slice(0, -1) : base;
    const pattern = new RegExp(`(^|[ -])${sing.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}s?$`);
    for (const [m, n] of named) {
      if (m === id || n === base || n === sing || pre.has(m) || notKin.has(m) || !pattern.test(n)) continue;
      if (!cats.every((cat) => members.get(cat).has(m))) continue;
      if (species && !animals.get(m).sci?.toLowerCase().startsWith(`${sci} `)) {
        (lookalikes.get(base) ?? lookalikes.set(base, new Set()).get(base)).add(m);
        continue;
      }
      if (!species && !ownWord.has(id) && animals.get(m).rank === "species" && !extinctNow.has(m))
        (kin.get(id) ?? kin.set(id, new Set()).get(id)).add(m);
      for (const iso of where.get(m) ?? []) {
        if (ownWord.has(id)) tally.set(iso, (tally.get(iso) ?? 0) + 1);
        else placeAdd(iso, id);
      }
    }
  }
  for (const [iso, n] of tally) if (n >= 2) placeAdd(iso, id);
}
// A genus or family with no word kin has the living species below it (Bee-eater: all the bee-eaters). Word kin go
// first: the species named "… barn owl" are what "barn owl" means, not all of Tyto.
for (const id of taxa) {
  if (!GROUP_RANKS.has(animals.get(id).rank) || pre.has(id) || !read(id)) continue;
  const species = [...below([id])].filter((m) => animals.get(m)?.rank === "species" && !pre.has(m) && !extinctNow.has(m));
  if (species.length && !kin.has(id)) kin.set(id, new Set(species));
}
// What an animal TRAIT_FIXES adds brings with it, which the data's gaps would otherwise leave out while it counts: a
// species its subspecies (Giraffe: Reticulated giraffe; not in RANGE_CATEGORIES), and a group listed in TRAIT_KIN its kin (Kookaburra: every
// "… kookaburra") or else the living species below it, with their subspecies.
for (const id of RANGE_CATEGORIES) if (!TRAIT_FIXES[id]) throw new Error(`RANGE_CATEGORIES: no fixes for ${id}`);
for (const [id, kinOf] of Object.entries(TRAIT_KIN)) {
  if (!TRAIT_FIXES[id]) throw new Error(`TRAIT_KIN: no fixes for ${id}`);
  for (const t of kinOf) if (!idOf(t)) throw new Error(`TRAIT_KIN: no animal titled ${t}`);
}
for (const [id, { add = [], remove = [] }] of Object.entries(TRAIT_FIXES)) {
  const s = members.get(id);
  const out = new Set(remove.map(idOf));
  for (const t of new Set([...add, ...(TRAIT_KIN[id] ?? [])])) {
    const gid = idOf(t);
    if (!out.has(gid)) s.add(gid);
    let top = [gid];
    if (TRAIT_KIN[id]?.includes(t)) {
      // Its kin, the species below it, and the mammals or birds named "… <its word>" (Tern, Duck: no kin of their
      // own, as a subfamily and a farm word; Giraffe: the other giraffe species are beside it, not below).
      // A name only counts in the group's own animal groups too: a flying fox (a bat) isn't a meat-eating fox.
      const cats = livingGroups.filter((cat) => members.get(cat).has(gid));
      const cls = members.get(/** @type {any} */ (TRAIT_CATEGORIES.find(([cid]) => cid === id))[2]);
      const inGroups = (m) => cls.has(m) && cats.every((cat) => members.get(cat).has(m));
      const word = stripNote(animals.get(gid).title).toLowerCase();
      const pattern = new RegExp(`(^|[ -])${word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`);
      top = [
        ...(kin.get(gid) ?? []),
        ...[...below([gid])].filter((m) => m !== gid && animals.get(m)?.rank === "species"),
        ...named.filter(([m, n]) => m !== gid && n !== word && pattern.test(n) && inGroups(m)).map(([m]) => m),
      ];
    } else if (!SPECIES_OR_BELOW.has(animals.get(gid)?.rank) || RANGE_CATEGORIES.includes(id)) continue;
    let n = 0;
    for (const m of below(top))
      if (m !== gid && animals.has(m) && !pre.has(m) && !extinctNow.has(m) && !out.has(m) && !s.has(m)) {
        s.add(m);
        n++;
      }
    if (n && process.env.SHOW_BROUGHT) console.log(`  ${id}: ${t} +${n}`);
  }
}
// A group takes a status or trait when 80%+ of its living species have it, as group words do for groups (all gorillas
// are critically endangered, shrews weigh under 100 g), unless TRAIT_FIXES takes it out. For traits, only species the
// status or trait data covers are counted (Desert elephant, a population with no status of its own, isn't).
const hasStatus = union(...statusOf.values());
const hasData = {
  mammal: (m) => c.elton.mammal.has(m) || c.pantheria.has(m),
  bird: (m) => c.elton.bird.has(m) || c.avonet.has(m),
  status: (m) => hasStatus.has(m),
};
for (const [id, , kind] of TRAIT_CATEGORIES) {
  const s = members.get(id);
  const out = new Set(TRAIT_FIXES[id]?.remove?.map(idOf));
  for (const [g, all] of kin) {
    const ms = [...all].filter(hasData[kind] ?? (() => true));
    // A status needs half the species rated: the few moths IUCN has rated are mostly threatened, but moths aren't.
    if (kind === "status" && ms.length < 0.5 * all.size) continue;
    if (ms.length >= 2 && !s.has(g) && !out.has(g) && ms.filter((m) => s.has(m)).length >= GROUP_WORD_SHARE * ms.length) s.add(g);
  }
}
const continent = new Map();
for (const [iso, name] of continentRows) {
  const k = name.replace("Insular Oceania", "Oceania");
  continent.set(k, union(continent.get(k) ?? new Set(), place.get(iso) ?? new Set()));
}
c.place = (iso) => place.get(iso) ?? new Set();
c.continent = (name) => continent.get(name) ?? new Set();
const fame = (s) => [[...s].filter((id) => viewsOf(id) >= KNOWN).length, [...s].filter((id) => viewsOf(id) >= FAMOUS_VIEWS).length];
const placeName = (iso) =>
  COUNTRY_NAMES[iso] ??
  countryName
    .get(iso)
    ?.replace(/\s*\(.*\)$/, "")
    .replace(/,.*$/, "") ??
  iso;
// Pets and farm animals are in every place (but Antarctica), added only now so the groups above them (Canidae,
// Bovid) don't spread to every place too.
for (const id of keptEverywhere) for (const iso of PLACES) if (iso !== "AQ") placeAdd(iso, id);
const notNativeIn = (iso) =>
  new Set(
    Object.entries(ENDANGERED_ONLY_IN)
      .filter(([, isos]) => !isos.includes(iso))
      .map(([title]) => idOf(title)),
  );
for (const title of Object.keys(ENDANGERED_ONLY_IN)) if (!idOf(title)) throw new Error(`ENDANGERED_ONLY_IN: no animal titled ${title}`);
const placeKinds = (iso, ids) => {
  const clears = ([, , rule]) => {
    // Pets and farm animals don't help a place over the bar.
    const [known, famous] = fame(minus(rule(ids, c), keptEverywhere, notNativeIn(iso)));
    return known >= PLACE_BAR.known && famous >= PLACE_BAR.famous;
  };
  const picked = [...PLACE_KINDS, ENDANGERED_PLACE].filter(clears).concat(NARROW_PLACE_KINDS.filter(clears).slice(0, 1));
  const old = [...PLACE_KINDS, ENDANGERED_PLACE, ...NARROW_PLACE_KINDS].filter(
    (k) => !picked.includes(k) && previous.has(`${k[0]}-of-${iso.toLowerCase()}`),
  );
  return [...picked, ...old];
};
for (const iso of [...PLACES].sort((a, b) => placeName(a).localeCompare(placeName(b)))) {
  const ids = place.get(iso) ?? new Set();
  for (const [kind, prefix, rule] of placeKinds(iso, ids)) {
    const id = `${kind}-of-${iso.toLowerCase()}`;
    // A place's endangered animals: not its pets (the Golden hamster is endangered, but only in the wild in Syria),
    // nor an animal endangered only at home (ENDANGERED_ONLY_IN).
    members.set(id, kind === "endangered" ? minus(rule(ids, c), keptEverywhere, notNativeIn(iso)) : rule(ids, c));
    categories.push({ id, title: `${prefix} ${placeName(iso)}`, kind: "place", country: iso });
  }
}
for (const [kind, a, b] of PLACE_PAIRS) {
  const [, prefix, rule] = /** @type {(typeof PLACE_KINDS)[0]} */ ([...PLACE_KINDS, ...NARROW_PLACE_KINDS].find(([k]) => k === kind));
  const id = `${kind}-of-${a.toLowerCase()}-${b.toLowerCase()}`;
  members.set(id, rule(union(place.get(a) ?? new Set(), place.get(b) ?? new Set()), c));
  categories.push({ id, title: `${prefix} ${placeName(a)} or ${placeName(b)}`, kind: "place", countries: [a, b] });
}

// ── 7. Names and combos ────────────────────────────────────────────────
// Filled twice: here by the names on cards (so who's kept below sees them), and again once every animal's names are
// known (step 9), when an animal is also in one by any of its English names, for when that's the name typed.
const nameRules = [...NAME_RULES.slice(0, PERSON_NAME_AT), PERSON_NAME, ...NAME_RULES.slice(PERSON_NAME_AT)];
// A card's name: SHOWN's English name for a Latin title, else an English title.
const cardOf = (id, shownBy) => shownBy.get(id) ?? (isEnglish(id) ? stripNote(animals.get(id).title) : null);
const shownFirst = new Map(Object.entries(SHOWN).map(([t, n]) => [idOf(t), n]));
const nonBreeds = [...animals.values()].filter((a) => a.kind !== "breed").map((a) => a.id);
// One-word names of famous animals, for Animal in the name and Habitat in the name (the game gets them too).
c.animalWords = new Set(
  nonBreeds
    .filter((id) => viewsOf(id) >= FAMOUS_VIEWS)
    .map((id) => cardOf(id, shownFirst))
    .filter((n) => n && !/[ -]/.test(n))
    .map(normalize),
);
const fits = (test, name) => (test ? test(normalize(name), c.animalWords) : NAMED_AFTER_PERSON.test(name));
// Name combos and the name categories they're made of: an animal in a name category only by another name is in its
// combos the same way.
const NAME_COMBOS = {
  "bird-colour-name": ["bird", "colour-name"],
  "mammal-colour-name": ["mammal", "colour-name"],
  "mammal-person-name": ["mammal", "person-name"],
};
const nameExtras = new Map(); // category → animals in it only by a name other than their card's
const fillNames = (ids, shownBy, namesFor) => {
  for (const [id, , test] of nameRules) {
    const cards = new Set();
    const extra = new Set();
    for (const a of ids) {
      const card = cardOf(a, shownBy);
      if (card && fits(test, card)) cards.add(a);
      // Named after a person by another name only when it's the card's name with the "'s" (Steller's sea lion), not
      // any name with one ("World's largest jellyfish").
      else if (
        namesFor?.(a).some(
          (n) => fits(test, n) && (test || (/'s \w/.test(n) && normalize(n.replace(/'s\b/g, "")) === normalize(card ?? ""))),
        )
      )
        extra.add(a);
    }
    members.set(id, cards);
    nameExtras.set(id, extra);
  }
  for (const [id, , rule] of COMBOS) members.set(id, rule(c));
  for (const [id, [group, names]] of Object.entries(NAME_COMBOS)) nameExtras.set(id, inter(c.cat(group), nameExtras.get(names)));
};
fillNames(nonBreeds, shownFirst);
for (const [id, title] of nameRules) categories.push({ id, title, kind: id.startsWith("starts-") ? "letter" : "name" });
for (const [id, title] of COMBOS) categories.push({ id, title, kind: "combo" });

// ── 8. Who's kept ──────────────────────────────────────────────────────
// Animals read at least once a day, plus every member of a small category (so it keeps its long tail), pets, farm
// animals and group words, and whatever a kept subspecies or breed counts as.
const keep = new Set(
  [...animals.values()].filter((a) => viewsOf(a.id) >= KEEP || a.kind === "domestic" || a.kind === "group").map((a) => a.id),
);
for (const s of members.values()) if ([...s].filter((id) => viewsOf(id) >= KEEP).length < SMALL_CATEGORY) for (const id of s) keep.add(id);
// A subspecies (Bengal tiger) and a breed score as the animal they count as. A subspecies read more than its species
// (Dingo, Mountain gorilla) is the animal people mean, so it stands on its own.
const countsAs = new Map();
for (const [id, p] of parentOf) if (keep.has(id) && animals.has(p) && !domestic.has(id) && viewsOf(p) >= viewsOf(id)) countsAs.set(id, p);
for (const [id, p] of breedOf) if (keep.has(id)) countsAs.set(id, p);
for (const p of countsAs.values()) keep.add(p);

// ── 9. Names people can type ───────────────────────────────────────────
console.log("Names…");
const altLabels = new Map();
for (const [t, l] of await query("alt-labels", QUERIES.altLabels)) (altLabels.get(t) ?? altLabels.set(t, []).get(t)).push(l);
// Wikipedia redirects to each kept article ("Panthera leo" → Lion), fetched 50 articles at a time and saved as we go.
const redirectsFile = path.join(CACHE, "redirects.json");
const redirects = fs.existsSync(redirectsFile) ? JSON.parse(fs.readFileSync(redirectsFile, "utf8")) : {};
const needRedirects = [...keep].map((id) => animals.get(id).title).filter((t) => !(t in redirects));
if (needRedirects.length) console.log(`  redirects for ${needRedirects.length} articles…`);
for (let i = 0; i < needRedirects.length; i += 50) {
  const batch = needRedirects.slice(i, i + 50);
  let params = { action: "query", prop: "redirects", rdprop: "title", rdlimit: "max", titles: batch.join("|") };
  for (const t of batch) redirects[t] ??= [];
  for (;;) {
    const data = await wikipedia(params);
    const original = new Map((data.query?.normalized ?? []).map((n) => [n.to, n.from]));
    for (const p of data.query?.pages ?? []) {
      const key = original.get(p.title) ?? p.title;
      redirects[key] = [...(redirects[key] ?? []), ...(p.redirects ?? []).map((r) => r.title)];
    }
    if (!data.continue) break;
    params = { ...params, ...data.continue };
  }
  if ((i / 50) % 20 === 19 || i + 50 >= needRedirects.length) {
    fs.writeFileSync(redirectsFile, JSON.stringify(redirects));
    console.log(`  ${Math.min(i + 50, needRedirects.length)} of ${needRedirects.length}`);
  }
}

// One name, one animal: a name goes to the animal people mean by it (FAMOUS, NICKNAMES), else the animal whose
// article it is, else the one whose Latin name it is, else the most read.
const blocked = new Set(BLOCKED_NAMES);
const owner = new Map(); // normalized name → [rank, views, id]
const written = new Map(); // normalized name → as written, with its "'s" if any form has one (for Named after a person)
const claim = (raw, id, rank) => {
  if (!raw || JUNK_REDIRECT.test(raw) || /[:/]/.test(raw) || /^List of/i.test(raw)) return;
  const n = normalize(stripNote(raw));
  if (n.length < 2 || !/[a-z]/.test(n) || blocked.has(n)) return;
  if (!written.has(n) || (/'s\b/.test(raw) && !/'s\b/.test(written.get(n)))) written.set(n, stripNote(raw));
  const bid = [rank, viewsOf(id), id];
  const cur = owner.get(n);
  if (!cur || bid[0] > cur[0] || (bid[0] === cur[0] && bid[1] > cur[1])) owner.set(n, bid);
};
for (const id of keep) {
  const a = animals.get(id);
  claim(a.title, id, 2);
  if (a.sci) claim(a.sci, id, 1);
  for (const l of altLabels.get(id) ?? []) claim(l, id, 0);
  for (const r of redirects[a.title] ?? []) if (!SECTION_REDIRECT.test(normalize(stripNote(r)))) claim(r, id, 0);
}
for (const [typed, title] of [...Object.entries(FAMOUS), ...Object.entries(NICKNAMES)]) {
  const id = idOf(title);
  if (id && keep.has(id)) owner.set(normalize(typed), [3, viewsOf(id), id]);
}
// What a card shows: the title, or an English name for a Latin title (see SHOWN). A Latin group's FAMOUS word works
// too (pigeon → Columbidae shows "Pigeon"); a genus or species keeps its own name (Tyrannosaurus, not "T rex").
const latinTitle = (id) => {
  const a = animals.get(id);
  return a.kind === "taxon" && !!a.sci && stripNote(a.title).toLowerCase() === a.sci.toLowerCase();
};
const aboveGenus = (id) => !GENUS_OR_BELOW.has(animals.get(id).rank);
const shown = new Map();
const keptByTitle = new Map([...keep].map((id) => [animals.get(id).title, id]));
for (const [title, name] of Object.entries(SHOWN)) {
  // Breeds aren't in idOf's titles (Nordlandshest/Lyngshest): by their kept titles.
  const id = keptByTitle.get(title) ?? idOf(title);
  if (id && keep.has(id)) shown.set(id, name);
  else console.log(`  SHOWN: no kept animal titled ${title}`);
}
for (const [typed, title] of [...Object.entries(FAMOUS), ...Object.entries(NICKNAMES)]) {
  const id = idOf(title);
  if (id && keep.has(id) && !shown.has(id) && latinTitle(id) && aboveGenus(id)) shown.set(id, typed[0].toUpperCase() + typed.slice(1));
}
for (const [id, name] of shown) claim(name, id, 1.5);
// Two animals that show the same name (Python the family and the genus) score as the more read one, where it fits.
{
  const byShown = new Map();
  for (const id of keep) {
    if (animals.get(id).kind !== "taxon" || countsAs.has(id)) continue;
    const name = (shown.get(id) ?? stripNote(animals.get(id).title)).toLowerCase();
    (byShown.get(name) ?? byShown.set(name, []).get(name)).push(id);
  }
  for (const ids of byShown.values()) {
    if (ids.length < 2) continue;
    const [top, ...rest] = ids.sort((a, b) => viewsOf(b) - viewsOf(a));
    for (const id of rest) if (livingGroups.some((cat) => members.get(cat).has(id) && members.get(cat).has(top))) countsAs.set(id, top);
  }
}
const namesOf = new Map();
for (const [n, [, , id]] of owner) (namesOf.get(id) ?? namesOf.set(id, []).get(id)).push(n);
// The name categories again, now by every English name too (never a Latin one: an English card covers Alligator).
fillNames(
  [...keep].filter((id) => animals.get(id).kind !== "breed"),
  shown,
  (id) => (namesOf.get(id) ?? []).filter((n) => !latinNames.has(n)).map((n) => written.get(n) ?? n),
);

// ── 10. Write ──────────────────────────────────────────────────────────
// Categories: only members that are kept. Counts of all members, known (5+ views a day) and famous (100+).
const kept = [...keep].sort((a, b) => viewsOf(b) - viewsOf(a) || animals.get(a).title.localeCompare(animals.get(b).title));
const index = new Map(kept.map((id, i) => [id, i]));
/** @type {Map<string, any>} */
const catsOf = new Map(kept.map((id) => [id, []]));
// Never answers: classes and anything wider (Bird, Mammal, Vertebrate). They stay matchable, so the game can say
// why they don't count.
// Except the ones people name as a kind (Starfish, Centipede: see KINDS).
const kinds = titled(...KINDS);
const tooBroad = new Set([...keep].filter((id) => TOO_BROAD_RANKS.includes(animals.get(id).rank) && !kinds.has(id)));
for (const id of titled(...NO_ANSWER)) tooBroad.add(id);
// A Latin group with no English name (Felidae, Carnivora) isn't an answer for a place: it's not a kind of animal
// people would name there. It still counts in its own group (Felidae is a Member of the cat family).
const latinGroup = (id) => latinTitle(id) && aboveGenus(id) && !shown.has(id);
const placeCategory = (cat) => cat.kind === "place" || cat.id.includes("-of-");
// A place that falls below the bar once the members are final (too-broad groups out) is dropped.
/** @type {Map<string, any>} */
const finalMembers = new Map(
  categories.map((cat) => [
    cat.id,
    [...members.get(cat.id)].filter(
      (id) => keep.has(id) && !tooBroad.has(id) && !ownGroups.get(cat.id)?.has(id) && !(placeCategory(cat) && latinGroup(id)),
    ),
  ]),
);
const passes = (cat) => {
  const [known, famous] = fame(minus(finalMembers.get(cat.id), keptEverywhere));
  return cat.kind !== "place" || (known >= PLACE_BAR.known && famous >= PLACE_BAR.famous);
};
const retired = new Set(
  categories
    .filter((cat) => (!passes(cat) || RETIRED.includes(cat.id) || previous.get(cat.id)?.retired) && previous.has(cat.id))
    .map((cat) => cat.id),
);
for (const [id] of previous) if (!members.has(id)) throw new Error(`Category ${id} is gone: saved games use it`);
// Never a top answer (notTop in src/games/wildcard/animals.ts).
const notTop = titled("Passerine");
// How well known each animal is, which sets its points.
const ratings = JSON.parse(fs.readFileSync(path.join(HERE, "known.json"), "utf8"));
const fameById = mixFame(
  kept.map((id) => {
    const [rating, books] = ratings[id.slice(1)] ?? [];
    return { id, views: viewsOf(id), rating: viewsOf(id) >= RATED_VIEWS ? rating : null, books };
  }),
);
// A subspecies scores as its species, which is at least as well known (Grizzly bear, a Brown bear).
for (const [id, p] of countsAs) if (fameById.get(id) > fameById.get(p)) fameById.set(p, fameById.get(id));
const fameOf = (id) => fameById.get(id) ?? 0;
const categoryList = categories
  .filter((cat) => passes(cat) || retired.has(cat.id))
  .map((cat, i) => {
    const s = finalMembers.get(cat.id);
    for (const id of s) catsOf.get(id).push(i);
    const [known, famous] = fame(s);
    const group = Object.keys(OVERLAP_GROUPS).find((g) => OVERLAP_GROUPS[g].includes(cat.id));
    // Breed tiers: the fame an answer needs for Famous, Common, Rare and Exotic (see BREED_TIER_SHARES).
    let tiers;
    if (cat.kind === "breed") {
      const fames = s.map(fameOf).sort((a, b) => b - a);
      let share = 0;
      tiers = BREED_TIER_SHARES.map((x) => fames[Math.min(fames.length - 1, Math.max(0, Math.floor(fames.length * (share += x)) - 1))]);
    } else {
      // Too few easy answers: the best known move up (see MIN_FAMOUS). Not pets in places (they're always Famous), nor
      // Latin names (Hominidae, Homo sapiens), which no one would list, though fossils go by a genus. As the
      // game's top answers (topIn in src/games/wildcard/animals.ts).
      const fossils = cat.kind === "prehistoric" || /^dino-|^prehistoric-/.test(cat.id);
      const fames = [...minus(s, placeCategory(cat) ? keptEverywhere : new Set())]
        .filter((id) => !latinGroup(id) && !notTop.has(id) && (fossils || shown.has(id) || !latinTitle(id)))
        .map(fameOf)
        .sort((a, b) => b - a);
      const at = (n) => fames[Math.min(n, fames.length) - 1] ?? 0;
      const [famous, common, rare, exotic] = TIERS.slice(0, 4).map((t) => t.minFame);
      const f = Math.min(famous, at(MIN_FAMOUS));
      const cm = Math.min(common, f, at(MIN_EASY));
      // Rare and Exotic start as far down from the new Common line as usual, in proportion (rated animals' fame starts
      // at 1,000).
      const down = (from, usual, start) =>
        Math.min(usual, Math.floor(1000 + ((Math.max(from, 1000) - 1000) * (usual - 1000)) / (start - 1000)));
      const r = Math.min(down(cm, rare, common), cm);
      const e = Math.min(down(r, exotic, rare), r);
      if (f < famous || cm < common) tiers = [f, cm, r, e];
    }
    const own = [...(ownGroups.get(cat.id) ?? [])].filter((id) => index.has(id)).map((id) => index.get(id));
    return {
      ...cat,
      ...(group && { group }),
      ...(own.length && { own }),
      ...(tiers && { tiers }),
      ...(retired.has(cat.id) && { retired: true }),
      count: s.length,
      known,
      famous,
    };
  });
// Animals in a name category only by another of their names: they count when that name is typed (the game checks).
categoryList.forEach((cat, i) => {
  for (const id of nameExtras.get(cat.id) ?? [])
    if (keep.has(id) && !tooBroad.has(id) && !catsOf.get(id).includes(i)) catsOf.get(id).push(i);
});
const qnum = (id) => Number(id.slice(1));
// An animal's title is always one of its names, so it isn't repeated in the lists; the few whose title is another
// animal's name (Kite (bird), whose "kite" is someone else's) are listed in notTitled.
const notTitled = [];
const rows = kept.map((id, i) => {
  const a = animals.get(id);
  const own = normalize(stripNote(a.title));
  const names = (namesOf.get(id) ?? []).sort();
  if (!names.includes(own)) notTitled.push(i);
  // Latin names only match exactly (no typos), so they're kept apart from the names people type.
  // An English word that's only some other animal's Latin name (Armadillo, a woodlouse genus) is English here, for
  // animals people look up (not Extra extra, a fossil whose "extra" isn't how anyone means it).
  const english = (n) => (n === own && isEnglish(id)) || (viewsOf(id) >= 50 && englishWords.has(n) && !ownLatin.get(id)?.has(n));
  const latin = names.filter((n) => latinNames.has(n) && !english(n));
  const typed = names.filter((n) => !latin.includes(n));
  const row = [qnum(id), a.title, viewsOf(id), typed.filter((n) => n !== own), latin, catsOf.get(id)];
  if (countsAs.has(id)) row.push(index.get(countsAs.get(id)));
  return row;
});
// A title whose word no kept animal has (Roosterfish's went to its family, which isn't kept) is the animal's own name.
for (let k = notTitled.length - 1; k >= 0; k--) {
  const i = notTitled[k];
  const own = normalize(stripNote(animals.get(kept[i]).title));
  if (!index.has(owner.get(own)?.[2]) && !blocked.has(own)) {
    notTitled.splice(k, 1);
  }
}
// English words aren't typos of an animal (stallion isn't Stellion, a lizard; house isn't Horse): the game takes a typo
// as the name it's closest to, so English words that aren't names are blocked, as baby names are. TYPO_WORDS are
// words that are typos people make (hoarse).
{
  const titled = new Set(notTitled);
  const exact = new Set();
  rows.forEach((row, i) => {
    for (const n of row[3]) exact.add(n);
    if (!titled.has(i)) exact.add(normalize(stripNote(row[1])));
  });
  // Names by length and first letter, with the letters in them (a typo's letters differ by at most 2 per typo, a quick
  // way to skip most names).
  const lettersOf = (x) => {
    let m = 0;
    for (let i = 0; i < x.length; i++) {
      const c = x.charCodeAt(i) - 97;
      m |= 1 << (c >= 0 && c < 26 ? c : 26);
    }
    return m;
  };
  const differing = (m) => {
    let n = 0;
    for (; m; m &= m - 1) n++;
    return n;
  };
  const buckets = new Map();
  for (const n of exact) {
    if (n.length < 5) continue;
    const k = `${n.length} ${n[0]}`;
    (buckets.get(k) ?? buckets.set(k, []).get(k)).push([n, lettersOf(n)]);
  }
  const seen = [];
  for (const w of englishWords) {
    const max = allowedTypos(w.length);
    if (!max || exact.has(w) || blocked.has(w) || TYPO_WORDS.has(w) || singulars(w).some((x) => exact.has(x))) continue;
    const letters = lettersOf(w);
    let near = null;
    for (let len = w.length - max; len <= w.length + max && !near; len++)
      for (const [n, nLetters] of buckets.get(`${len} ${w[0]}`) ?? []) {
        const limit = Math.min(max, allowedTypos(n.length));
        if (differing(letters ^ nLetters) <= 2 * limit && sameStarts(w, n) && distance(w, n, limit) <= limit) {
          near = n;
          break;
        }
      }
    if (near) {
      blocked.add(w);
      seen.push(`${w} ${near}`);
    }
  }
  if (process.env.SHOW_TYPO_WORDS) fs.writeFileSync(process.env.SHOW_TYPO_WORDS, seen.join("\n"));
}
fs.mkdirSync(OUT, { recursive: true });
const built = new Date().toISOString().slice(0, 10);
const animalsOut = path.join(OUT, "animals.json");
// animals: [Wikidata number, title, views a day, other names, Latin names, category indexes, index of the animal it
// counts as (subspecies and breeds)], most read first. Names are normalized (see normalize above); the title's own
// name (normalized, without its "(bird)" note) counts too, unless the animal is in notTitled; a Latin title is in the
// Latin list, so it matches exactly only.
// fame: how well known the animals over RATED_VIEWS are (the first in the list), for their points.
// blocked: names that are no animal (baby names like "puppy"), so a typo of one isn't taken for another animal.
// shown: what a card says for animals whose title is a Latin name people don't use (index → name).
// everywhere: pets and farm animals (EVERYWHERE), Common in every place round.
// also: words that mean more than one animal (buffalo), → the indexes to try, in order, when the first doesn't fit.
// ALSO first, then a species word's look-alikes (most read first).
const also = {};
for (const [typed, titles] of Object.entries(ALSO)) {
  const ids = titles.map(idOf);
  if (ids.some((id) => !id || !keep.has(id))) throw new Error(`ALSO: no kept animal for ${typed}`);
  if (owner.get(normalize(typed))?.[2] !== ids[0]) throw new Error(`ALSO: ${typed} isn't ${titles[0]}'s name`);
  also[normalize(typed)] = ids.slice(1).map((id) => index.get(id));
}
for (const [word, ids] of lookalikes) {
  const n = normalize(word);
  const first = owner.get(n)?.[2];
  if (!first) continue;
  const more = [...ids].filter((id) => keep.has(id) && id !== first).sort((a, b) => viewsOf(b) - viewsOf(a));
  const list = [...new Set([...(also[n] ?? []), ...more.map((id) => index.get(id))])];
  if (list.length) also[n] = list;
}
// A title whose word is another animal's (Beluga, the sturgeon; Harrier, the dog) is tried when that one doesn't fit:
// for animals people read about, not a genus sharing its family's word or an obscure namesake (Shark, a moth).
for (const i of notTitled) {
  const title = animals.get(kept[i]).title;
  if (viewsOf(kept[i]) < 15 || /\((genus|subgenus|family|subfamily|order|tribe|[A-Z][a-z]+)\)$/.test(title)) continue;
  const n = normalize(stripNote(title));
  const first = index.get(owner.get(n)?.[2]);
  if (first == null || first === i) continue;
  also[n] = [...new Set([...(also[n] ?? []), i])];
}
const shownOut = Object.fromEntries([...shown].map(([id, name]) => [index.get(id), name]));
fs.writeFileSync(
  animalsOut,
  JSON.stringify({
    built,
    month,
    animals: rows,
    fame: kept.filter((id) => viewsOf(id) >= RATED_VIEWS).map(fameOf),
    notTitled,
    shown: shownOut,
    also,
    everywhere: [...keptEverywhere].filter((id) => index.has(id)).map((id) => index.get(id)),
    words: [...c.animalWords].sort(),
    blocked: [...blocked].sort(),
  }),
);
const categoriesOut = path.join(OUT, "categories.json");
fs.writeFileSync(categoriesOut, JSON.stringify({ built, categories: categoryList }));
for (const file of [animalsOut, categoriesOut]) {
  console.log(`Wrote ${path.relative(process.cwd(), file)} (${(fs.statSync(file).size / 1e6).toFixed(1)} MB)`);
}
console.log(`${kept.length} animals, ${categoryList.length} categories, in ${Math.round((Date.now() - started) / 1000)}s`);
