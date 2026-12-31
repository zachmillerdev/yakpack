// Finds the women for the categories Wikidata can't answer well (been in a Marvel movie, been on Sesame Street), from
// English Wikipedia's lists, categories and film articles, plus Wikidata's casts, into lists.json:
//   node scripts/her-name/lists.mjs            all of them (what's downloaded is kept in .cache/pages)
//   node scripts/her-name/lists.mjs marvel     only these
//   WHY="Zendaya,Cher" node scripts/her-name/lists.mjs horror    also says which films put them there
// Then run grade.mjs (how easy each answer is) and build.mjs. A woman with an English article counts even when fewer
// Wikipedias cover her than the main list asks for: build.mjs adds her to it.
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { INCLUDE, LIST_FIXES, WOMEN } from "./people.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const CACHE = path.join(HERE, ".cache/pages");
const OUT = path.join(HERE, "lists.json");
const AGENT = "yakpack-data-build/1.0 (https://yakpack.fun)";
fs.mkdirSync(CACHE, { recursive: true });
/** Article titles of women to explain. */
const WHY = (process.env.WHY ?? "").split(",").filter(Boolean);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ── Asking Wikipedia and Wikidata ──────────────────────────────────────
async function wiki(params) {
  for (let attempt = 1; ; attempt++) {
    const res = await fetch("https://en.wikipedia.org/w/api.php", {
      method: "POST",
      headers: { "User-Agent": AGENT },
      body: new URLSearchParams({ format: "json", formatversion: "2", ...params }),
    }).catch(() => null);
    if (res?.ok) return res.json();
    if (attempt === 8) throw new Error(`Wikipedia failed (${res?.status})`);
    await sleep(1000 * (Number(res?.headers.get("retry-after")) || 2 * attempt));
  }
}
async function sparql(query) {
  const prefixes = `PREFIX wd: <http://www.wikidata.org/entity/> PREFIX wdt: <http://www.wikidata.org/prop/direct/> `;
  for (let attempt = 1; ; attempt++) {
    const res = await fetch("https://qlever.dev/api/wikidata", {
      method: "POST",
      headers: { Accept: "application/sparql-results+json", "User-Agent": AGENT },
      body: new URLSearchParams({ query: prefixes + query }),
    });
    if (res.ok) return (await res.json()).results.bindings;
    if (attempt === 10) throw new Error(`Query failed (${res.status}): ${(await res.text()).slice(0, 300)}`);
    await sleep(1000 * (Number(res.headers.get("retry-after")) || 5) + 1000);
  }
}
const cacheFile = (kind, key) => path.join(CACHE, `${kind}-${createHash("sha1").update(key).digest("hex").slice(0, 20)}.json`);
/** Values by key, asking only for the ones not cached: `ask` gets up to `size` keys and returns a Map. */
async function cachedAll(kind, keys, size, ask) {
  const out = new Map();
  const need = [];
  for (const k of new Set(keys)) {
    const file = cacheFile(kind, k);
    if (fs.existsSync(file)) out.set(k, JSON.parse(fs.readFileSync(file, "utf8")));
    else need.push(k);
  }
  const batches = Array.from({ length: Math.ceil(need.length / size) }, (_, i) => need.slice(i * size, (i + 1) * size));
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      for (let b; (b = batches.shift());) {
        const got = await ask(b);
        for (const k of b) {
          const v = got.get(k) ?? null;
          fs.writeFileSync(cacheFile(kind, k), JSON.stringify(v));
          out.set(k, v);
        }
      }
    }),
  );
  return out;
}
/** What each asked-for title became, through spelling fixes and redirects. */
function resolver(query) {
  const step = new Map([...(query.normalized ?? []), ...(query.redirects ?? [])].map((x) => [x.from, x.to]));
  return (t) => {
    for (let i = 0; i < 3 && step.has(t); i++) t = step.get(t);
    return t;
  };
}
/** Each article's wikitext, without comments and footnotes. */
const articles = (titles) =>
  cachedAll("text", titles, 25, async (batch) => {
    const { query } = await wiki({
      action: "query",
      prop: "revisions",
      rvprop: "content",
      rvslots: "main",
      redirects: "1",
      titles: batch.join("|"),
    });
    const text = new Map(query.pages.map((p) => [p.title, p.revisions?.[0].slots.main.content]));
    const to = resolver(query);
    return new Map(batch.map((t) => [t, tidy(text.get(to(t)) ?? "")]));
  });
/** Each article's Wikidata number. */
const wikidataIds = (titles) =>
  cachedAll("id", titles, 50, async (batch) => {
    const { query } = await wiki({ action: "query", prop: "pageprops", ppprop: "wikibase_item", redirects: "1", titles: batch.join("|") });
    const id = new Map((query.pages ?? []).map((p) => [p.title, p.pageprops?.wikibase_item]));
    const to = resolver(query);
    return new Map(batch.map((t) => [t, id.get(to(t)) ?? null]));
  });
/** The articles in a Wikipedia category and the ones under it (`skip` leaves out subcategories by name). */
async function inCategory(root, { depth = 4, skip = /$^/ } = {}) {
  const found = new Set();
  const seen = new Set([root]);
  let level = [root];
  for (let d = 0; d <= depth && level.length; d++) {
    const members = await cachedAll("category", level, 1, async ([name]) => {
      const all = [];
      let next = {};
      do {
        const r = await wiki({
          action: "query",
          list: "categorymembers",
          cmtitle: `Category:${name}`,
          cmlimit: "500",
          cmnamespace: "0|14",
          ...next,
        });
        all.push(...r.query.categorymembers.map((m) => m.title));
        next = r.continue;
      } while (next);
      return new Map([[name, all]]);
    });
    level = [];
    for (const m of [...members.values()].flat()) {
      if (!m.startsWith("Category:")) found.add(m);
      else if (!seen.has(m.slice(9)) && !skip.test(m)) {
        seen.add(m.slice(9));
        level.push(m.slice(9));
      }
    }
  }
  return [...found];
}

// ── Reading an article ─────────────────────────────────────────────────
function tidy(text) {
  return text
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<ref[^>]*\/>/gi, "")
    .replace(/<ref[\s\S]*?<\/ref>/gi, "");
}
const title = (t) => {
  const s = t.replace(/_/g, " ").trim();
  return s.charAt(0).toUpperCase() + s.slice(1);
};
/** The people a bit of wikitext links to: [[links]] and {{sortname|First|Last}}. */
function links(text) {
  const out = [];
  for (const [, t] of text.matchAll(/\[\[([^\]|#]+)(?:\|[^\]]*)?\]\]/g)) if (!/^(:|File:|Image:|Category:)/i.test(t)) out.push(title(t));
  for (const [, args] of text.matchAll(/\{\{\s*sort ?name\s*\|([^{}]*)\}\}/gi)) {
    const all = args.split("|").map((a) => a.trim());
    if (all.some((a) => /^nolink\s*=/.test(a))) continue;
    const link = all.find((a) => /^(link|dab)\s*=/.test(a));
    const plain = all.filter((a) => !/^\w+\s*=/.test(a));
    const name = plain.slice(0, 2).join(" ").trim();
    if (link?.startsWith("dab")) out.push(title(`${name} (${link.split("=")[1].trim()})`));
    else out.push(title(link ? link.split("=")[1] : plain[2] || name));
  }
  return out;
}
const plainText = (s) =>
  s
    .replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, "$1")
    .replace(/\{\{[^{}]*\}\}/g, "")
    .replace(/<[^>]+>|'{2,}/g, "")
    .replace(/^[\s*:#;!|]+/, "")
    .trim();
/** Sections whose heading matches, each up to the next heading of its level or higher. */
function sections(text, heading) {
  const heads = [...text.matchAll(/^(={2,5})\s*(.*?)\s*\1\s*$/gm)];
  return heads.flatMap((h, i) => {
    if (!heading.test(h[2])) return [];
    const end = heads.slice(i + 1).find((n) => n[1].length <= h[1].length);
    return [text.slice(h.index + h[0].length, end?.index)];
  });
}
/**
 * A film's cast: its infobox's stars and voices, and its Cast section, where "Judi Dench as M" gives Judi Dench. A name
 * without a link there is usually linked higher up the article.
 */
function castOf(text) {
  const linked = new Map([...text.matchAll(/\[\[([^\]|#]+)(?:\|([^\]]*))?\]\]/g)].map(([, t, shown]) => [plainText(shown ?? t), title(t)]));
  const out = [];
  for (const [, field] of text.matchAll(/^\s*\|\s*(?:starring|voices)\s*=([\s\S]*?)(?=^\s*\||^\}\})/gim)) out.push(...links(field));
  for (const section of sections(text, /\b(cast|starring|voices|actors)\b/i))
    for (const line of section.split("\n")) {
      // Someone else says the part in another language's dub (Heidi Klum in German).
      if (/\bdub(s|bed)?\b/i.test(line)) continue;
      if (/^\s*[*:#]/.test(line)) {
        const actor = line.split(/\s(?:as|portrays|plays|voices)\s|\s[–—:-]\s|\.\.\.|:\s/)[0];
        const found = links(actor);
        const name = plainText(actor);
        if (found.length) out.push(...found);
        else if (linked.has(name)) out.push(linked.get(name));
      } else if (/^\s*[|!]/.test(line)) {
        out.push(...links(line));
        for (const cell of line.split(/\|\||\|/)) if (linked.has(plainText(cell))) out.push(linked.get(plainText(cell)));
      }
    }
  return out;
}
/**
 * The casts of these articles, leaving out any that aren't a film (or that `only` turns down).
 * @param {string[]} titles @param {(text: string) => boolean} [only]
 */
const cast = async (titles, only = () => true) =>
  [...(await articles(titles))].flatMap(([film, text]) => {
    if (!text || !/\{\{\s*Infobox (film|television)/i.test(text) || !only(text)) return [];
    const people = castOf(text);
    for (const who of WHY) if (people.includes(who)) console.log(`  ${who}: ${film}`);
    return people;
  });
/** By its short description ("1991 American animated film"), so not a remake with actors on screen. */
const animated = (text) => /\{\{\s*short description\s*\|[^}]*\b(animated|animation)\b/i.test(text);
/** Everyone linked in these articles, or only in the parts `part` gives. */
const linkedIn = async (pages, part = (t) => t) => {
  const texts = await articles(pages);
  for (const [t, text] of texts) if (!text) throw new Error(`No article: ${t}`);
  return [...texts.values()].flatMap((t) => links([part(t)].flat().join("\n")));
};
/** The films in the first linked cell of each table row, or listed with "*", in italics. */
const italics = (text) => [...text.matchAll(/''+\s*\[\[([^\]|#]+)(?:\|[^\]]*)?\]\]/g)].map(([, t]) => title(t));
const films = async (pages, part = (t) => t) => {
  const texts = await articles(pages);
  for (const [t, text] of texts) if (!text) throw new Error(`No article: ${t}`);
  return [...new Set([...texts.values()].flatMap((t) => italics([part(t)].flat().join("\n"))))];
};
/** Filed under horror itself: the horror categories' own subcategories wander (Mad Max, The Batman). */
const isHorror = (text) => /\[\[Category:[^\]]*\bhorror\b/i.test(text);
/** Not films of other companies' comics that Marvel came to own or print (Men in Black, Kingsman). */
const marvelOnly = (text) =>
  sections(text, /^From (Marvel imprints|Malibu|Icon)/).reduce((t, part) => t.replace(part, ""), text.split(/^==\s*Reception/m)[0]);
const HORROR_YEARS = [
  ...["1890s", "1900s", "1910s", "1920s", "1930s", "1940s", "1950s"].map((d) => d),
  ...Array.from({ length: 67 }, (_, i) => `${1960 + i}`),
];

/** "Friends season 1", "Friends season 2"… */
const numbered = (name, count) => Array.from({ length: count }, (_, i) => `${name} ${i + 1}`);
/** On the list of girl groups, but made up for a game and a film. */
const NOT_GROUPS = new Set(["K/DA", "Huntr/x"]);
/** Not on that list, but people think of them as one. */
const MORE_GROUPS = ["Labelle", "The Go-Go's", "The Bangles", "Sister Sledge", "Exposé (group)", "The Andrews Sisters", "The Runaways"];
/** An infobox field's text, up to the next field or the end of the box (often at the end of the field's last line). */
function field(text, start) {
  let depth = 0;
  for (let i = start; i < text.length; i++) {
    if (text.startsWith("{{", i)) {
      depth++;
      i++;
    } else if (text.startsWith("}}", i)) {
      if (--depth < 0) return text.slice(start, i);
      i++;
    } else if (!depth && text[i] === "\n" && /^\s*\|/.test(text.slice(i, i + 40))) return text.slice(start, i);
  }
  return "";
}
/** A group's members, past ones too: its infobox's, and the first name on each line of its Members section. */
const membersOf = (text) => [
  ...[...text.matchAll(/^\s*\|\s*(?:current_|past_)?members\s*=/gim)].flatMap((m) => links(field(text, m.index + m[0].length))),
  ...sections(text, /^((current|former|past|original|final) )*(members|line-?up)$/i).flatMap((part) =>
    part.split("\n").flatMap((line) => (/^\s*\*/.test(line) ? links(line).slice(0, 1) : [])),
  ),
];

/** The episodes with articles in these lists of them. */
const episodesIn = async (pages) =>
  [...(await articles(pages)).values()].flatMap((t) =>
    [...t.matchAll(/^\s*\|\s*Title\s*=\s*"?\[\[([^\]|#]+)/gm)].map(([, name]) => title(name)),
  );
/** Who's in these episodes: an episode's infobox lists its guests, or a film-length one's stars. */
const guests = async (episodes) =>
  [...(await articles(episodes)).values()].flatMap((t) => [
    ...[...t.matchAll(/^\s*\|\s*guests\s*=/gim)].flatMap((m) => links(field(t, m.index + m[0].length))),
    ...castOf(t),
  ]);

// ── Where each category's women come from ──────────────────────────────
// Each gives { titles } (Wikipedia articles, men and all: only women are kept) and { ids } (Wikidata numbers).
const wikidata = async (pattern) => (await sparql(`SELECT DISTINCT ?p WHERE { ${pattern} }`)).map((b) => b.p.value.split("/").at(-1));
const SOURCES = {
  "grammy-winners": async () => ({
    titles: await inCategory("Grammy Award winners", { skip: /nomin|works|albums|songs|recordings|groups|ensembles|orchestras/i }),
    ids: await wikidata("?p wdt:P166 ?a . ?a (wdt:P31|wdt:P279|wdt:P361)* wd:Q41254"),
  }),
  marvel: async () => ({
    titles: [
      ...(await cast(await films(["List of films based on Marvel Comics publications"], marvelOnly))),
      ...(await linkedIn([
        "List of Marvel Cinematic Universe film actors (The Infinity Saga)",
        "List of Marvel Cinematic Universe film actors (The Multiverse Saga)",
      ])),
    ],
  }),
  snl: async () => ({
    titles: [
      ...(await linkedIn(["A–D", "E–H", "I–L", "M–P", "Q–T", "U–Z"].map((l) => `List of Saturday Night Live guests (${l})`))),
      ...(await linkedIn(["List of Saturday Night Live cast members"])),
    ],
  }),
  simpsons: async () => ({
    titles: [
      ...(await linkedIn(["List of The Simpsons guest stars (seasons 1–20)", "List of The Simpsons guest stars"], (t) =>
        t.split("\n").filter((l) => l.startsWith("!scope")),
      )),
      ...(await linkedIn(["List of The Simpsons cast members"])),
    ],
  }),
  "sesame-street": async () => ({
    titles: [
      ...(await linkedIn(["List of guest stars on Sesame Street"])),
      ...(await linkedIn(["List of human Sesame Street characters"], (t) => t.split("\n").filter((l) => /^\s*[*|!]/.test(l)))),
    ],
  }),
  dwts: async () => ({ titles: await linkedIn(["List of Dancing with the Stars (American TV series) competitors"]) }),
  "hot-ones": async () => ({
    titles: await linkedIn(["List of Hot Ones episodes"], (t) => t.split("\n").filter((l) => /^\s*\|\s*Title\s*=/.test(l))),
  }),
  horror: async () => ({
    titles: await cast(
      [
        ...(await films(
          HORROR_YEARS.map((y) => `List of horror films of ${y.endsWith("s") ? "the " : ""}${y}`).filter((t) => !/the (18|190)/.test(t)),
        )),
        ...(await inCategory("American horror films", { depth: 2 })),
        ...(await inCategory("British horror films", { depth: 2 })),
      ],
      isHorror,
    ),
  }),
  christmas: async () => ({
    titles: await cast([...(await films(["List of Christmas films"])), ...(await inCategory("Christmas films", { depth: 4 }))]),
    ids: await wikidata("?m wdt:P136 wd:Q28026639 . ?m wdt:P161 ?p"),
  }),
  disney: async () => ({
    titles: await cast(
      [
        ...(await films(["List of Walt Disney Animation Studios films", "List of Pixar films"])),
        ...(await inCategory("Walt Disney Animation Studios films", { depth: 2 })),
        ...(await inCategory("Pixar animated films", { depth: 2 })),
        ...(await inCategory("Disneytoon Studios animated films", { depth: 1 })),
      ],
      animated,
    ),
    ids: await wikidata("?m wdt:P272 ?c . VALUES ?c { wd:Q1047410 wd:Q127552 wd:Q1229056 } ?m wdt:P725 ?p"),
  }),
  "time-cover": async () => ({
    titles: await linkedIn(
      ["1920s", "1930s", "1940s", "1950s", "1960s", "1970s", "1980s", "1990s", "2000s", "2010s", "2020s"].map(
        (d) => `List of covers of Time magazine (${d})`,
      ),
    ),
  }),
  "walk-of-fame": async () => ({
    titles: await linkedIn(["List of stars on the Hollywood Walk of Fame"], (t) =>
      t
        .split("\n")
        .filter((l) => l.startsWith("|"))
        .map((l) => l.split("||")[0]),
    ),
  }),
  "harry-potter": async () => ({
    titles: [
      ...(await cast([
        ...[
          "Philosopher's Stone",
          "Chamber of Secrets",
          "Prisoner of Azkaban",
          "Goblet of Fire",
          "Order of the Phoenix",
          "Half-Blood Prince",
        ].map((f) => `Harry Potter and the ${f} (film)`),
        "Harry Potter and the Deathly Hallows – Part 1",
        "Harry Potter and the Deathly Hallows – Part 2",
        "Fantastic Beasts and Where to Find Them (film)",
        "Fantastic Beasts: The Crimes of Grindelwald",
        "Fantastic Beasts: The Secrets of Dumbledore",
      ])),
      ...(await linkedIn(["List of Harry Potter (film series) cast members", "List of Fantastic Beasts cast members"])),
    ],
    ids: await wikidata("?m wdt:P179 wd:Q216930 . ?m wdt:P161 ?p"),
  }),
  bond: async () => ({
    titles: await cast([
      ...(await films(["List of James Bond films"])),
      ...(await inCategory("James Bond (film series) films", { depth: 1 })),
    ]),
    ids: await wikidata("?m wdt:P179 wd:Q2484680 . ?m wdt:P161 ?p"),
  }),
  "star-wars": async () => ({
    titles: [
      ...(await linkedIn(["List of Star Wars film actors"])),
      ...(await cast([
        "Star Wars (film)",
        "The Empire Strikes Back",
        "Return of the Jedi",
        "Star Wars: Episode I – The Phantom Menace",
        "Star Wars: Episode II – Attack of the Clones",
        "Star Wars: Episode III – Revenge of the Sith",
        "Star Wars: The Force Awakens",
        "Star Wars: The Last Jedi",
        "Star Wars: The Rise of Skywalker",
        "Rogue One",
        "Solo: A Star Wars Story",
        "Star Wars: The Clone Wars (film)",
        "The Mandalorian and Grogu",
        "Star Wars Holiday Special",
      ])),
    ],
  }),
  rappers: async () => ({
    titles: await inCategory("Women rappers", { depth: 4, skip: /groups|albums|songs/i }),
    ids: await wikidata("?p wdt:P106 wd:Q2252262"),
  }),
  // Each season's cast, recurring and guest lists.
  friends: async () => ({
    titles: [...(await articles(numbered("Friends season", 10))).values()].flatMap((t) =>
      sections(t, /\b(cast|guest|recurring)/i).flatMap((part) =>
        part.split("\n").flatMap((l) => (/^\s*[*|!]/.test(l) ? links(l).slice(0, 1) : [])),
      ),
    ),
  }),
  // Who's in it, not who they play (Amelia Earhart): each row's own heading.
  "horror-story": async () => ({
    titles: await linkedIn(["List of American Horror Story cast members"], (t) => t.split("\n").filter((l) => /^!\s*scope="?row/.test(l))),
  }),
  "white-lotus": async () => ({ titles: await cast(numbered("The White Lotus season", 3)) }),
  "game-of-thrones": async () => ({
    titles: sections([...(await articles(["List of Game of Thrones characters"])).values()][0], /^Cast$/).flatMap((part) =>
      part.split(/^\|-.*$/m).flatMap((row) => links(row.trim().split("\n")[0].split("||")[0]).slice(0, 1)),
    ),
  }),
  // Each season's and episode's cast, and who's named beside each character on the list of them: "'''Jo Bennett''' ([[Kathy Bates]])".
  "the-office": async () => {
    const seasons = numbered("The Office (American TV series) season", 9);
    return {
      titles: [
        ...(await cast(seasons)),
        ...(await guests(await episodesIn(seasons))),
        ...[...(await articles(["List of The Office (American TV series) characters"])).values()].flatMap((t) =>
          [...t.matchAll(/^\*?\s*'''.+?'''[^([\n]{0,40}\(([^()\n]*(?:\([^()\n]*\)[^()\n]*)*)\)/gm)].flatMap(([, who]) => links(who)),
        ),
      ],
    };
  },
  "black-mirror": async () => ({
    titles: await guests([
      ...(await episodesIn(["List of Black Mirror episodes"])),
      "White Christmas (Black Mirror)",
      "Black Mirror: Bandersnatch",
    ]),
  }),
  batman: async () => ({
    titles: await cast([
      "Batman (1966 film)",
      "Batman (1989 film)",
      "Batman Returns",
      "Batman: Mask of the Phantasm",
      "Batman Forever",
      "Batman & Robin (film)",
      "Catwoman (film)",
      "Batman Begins",
      "The Dark Knight",
      "The Dark Knight Rises",
      "Batman v Superman: Dawn of Justice",
      "The Lego Batman Movie",
      "Joker (2019 film)",
      "The Batman (film)",
      "Joker: Folie à Deux",
    ]),
  }),
  // The ones he directed.
  tarantino: async () => ({
    titles: await cast([
      "Reservoir Dogs",
      "Pulp Fiction",
      "Jackie Brown",
      "Kill Bill: Volume 1",
      "Kill Bill: Volume 2",
      "Death Proof",
      "Inglourious Basterds",
      "Django Unchained",
      "The Hateful Eight",
      "Once Upon a Time in Hollywood",
    ]),
  }),
  halftime: async () => ({ titles: await linkedIn(["List of Super Bowl halftime shows"], (t) => sections(t, /^History$/)) }),
  // Working as a child, not only famous then: Wikipedia files child actors and singers by country.
  "child-stars": async () => ({
    titles: (
      await Promise.all(
        [
          ...["American", "British", "English", "Canadian", "Australian", "Irish", "New Zealand"].map((c) => `${c} child actresses`),
          "American child singers",
          "Child pop musicians",
        ].map((c) => inCategory(c, { depth: 1 })),
      )
    ).flat(),
  }),
  // The artists credited on a number one song: a group's singers aren't on the list for its songs.
  "number-ones": async () => ({
    titles: await linkedIn(["List of artists who reached number one in the United States"], (t) =>
      t.split("\n").filter((l) => /^\s*\*\s*\[\[/.test(l) && /\(\d+/.test(l)),
    ),
  }),
  "girl-groups": async () => {
    const list = [...(await articles(["List of girl groups"])).values()][0];
    const groups = [...list.matchAll(/^\*+\s*\[\[([^\]|#]+)/gm)].map(([, t]) => title(t)).filter((t) => !NOT_GROUPS.has(t));
    return { titles: [...(await articles([...groups, ...MORE_GROUPS])).values()].flatMap(membersOf) };
  },
  billionaires: async () => ({ titles: await inCategory("Female billionaires", { depth: 1 }) }),
  // Everyone who ran for president, and the running mates parties picked: not women who only got a convention vote for
  // vice president (Gloria Steinem).
  "ran-for-president": async () => ({
    titles: await linkedIn(["List of female United States presidential and vice presidential candidates"], (t) => [
      ...sections(t, /^Presidential candidates$/),
      ...sections(t, /^Party nominees$/),
    ]),
  }),
};

// ── Keep the women ─────────────────────────────────────────────────────
const wanted = process.argv.slice(2);
const lists = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, "utf8")) : {};
for (const id of wanted.length ? wanted : Object.keys(SOURCES)) {
  const { titles, ids = [] } = await SOURCES[id]();
  const byTitle = await wikidataIds(titles);
  const all = [...new Set([...[...byTitle.values()].filter(Boolean), ...ids])];
  // Her English article's title, if she's a woman with one.
  const women = await cachedAll("woman", all, 1500, async (batch) => {
    const rows =
      await sparql(`PREFIX schema: <http://schema.org/> SELECT DISTINCT ?p ?t WHERE { VALUES ?p { ${batch.map((q) => `wd:${q}`).join(" ")} }
      ?p wdt:P31 wd:Q5 . ?p wdt:P21 ?g . VALUES ?g { ${WOMEN.map((q) => `wd:${q}`).join(" ")} }
      ?a schema:about ?p ; schema:isPartOf <https://en.wikipedia.org/> ; schema:name ?t }`);
    return new Map(rows.map((r) => [r.p.value.split("/").at(-1), r.t.value]));
  });
  // People people.mjs adds whatever Wikidata records (Miley Cyrus).
  for (const [t, q] of byTitle) if (q && INCLUDE.includes(q)) women.set(q, women.get(q) ?? t);
  const { add = {}, remove = [] } = LIST_FIXES[id] ?? {};
  const found = Object.fromEntries([...women].filter(([q, t]) => t && !remove.includes(q)));
  lists[id] = Object.fromEntries(Object.entries({ ...found, ...add }).sort(([a], [b]) => Number(a.slice(1)) - Number(b.slice(1))));
  fs.writeFileSync(OUT, JSON.stringify(lists));
  console.log(`${id.padEnd(16)} ${titles.length} links, ${Object.keys(lists[id]).length} women`);
}
