// Builds Offside's data from English Wikipedia:
//   node scripts/offside/build.mjs            (uses the cached articles)
//   node scripts/offside/build.mjs --refresh  (downloads every article again first: about 15 minutes, free)
// Writes src/games/offside/data/players.json and questions.json. Run it at the end of each season, then the tests.
//
// Who's in: every article in Wikipedia's "Premier League players" category whose statistics table we can read (see
// parse.mjs), with at least MIN_GAMES Premier League games. The Premier League's own stats can't be used: its terms
// forbid building a database from its site. Wikipedia's text is free to reuse with credit (the How to play sheet gives it).
//
// Saved games point at players by their Wikipedia title, which doesn't change when the list is rebuilt.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  HONOURS,
  careerTotals,
  honours,
  internationals,
  premierLeagueSeasons,
  premierLeagueTitles,
  seasonEurope,
  seasonLinks,
} from "./parse.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const CACHE = path.join(HERE, ".cache");
const PAGES = path.join(CACHE, "wikipedia-pages.json");
const SEASON_PAGES = path.join(CACHE, "season-pages.json");
const OUT = path.join(HERE, "../../src/games/offside/data");
const API = "https://en.wikipedia.org/w/api.php";
const AGENT = "yakpack-data-build/1.0 (https://yakpack.fun)";
/** Players with fewer Premier League games than this are left out, so the search isn't full of one-game loanees. */
const MIN_GAMES = 20;
const TEAM = 5;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function api(params) {
  const body = new URLSearchParams({ ...params, format: "json", formatversion: "2", maxlag: "5" });
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(API, { method: "POST", body, headers: { "User-Agent": AGENT } });
    if (res.ok) return res.json();
    if (attempt === 8) throw new Error(`Wikipedia said ${res.status}`);
    // Too many requests: wait as long as it asks.
    await sleep((Number(res.headers.get("retry-after")) || 15 * attempt) * 1000);
  }
}

/** Every article in the category, downloaded slowly (Wikipedia limits how fast you can ask), saved as we go. */
async function download() {
  const titles = [];
  let cont = {};
  for (;;) {
    const d = await api({
      action: "query",
      list: "categorymembers",
      cmtitle: "Category:Premier League players",
      cmlimit: "500",
      cmnamespace: "0",
      ...cont,
    });
    titles.push(...d.query.categorymembers.map((m) => m.title));
    if (!d.continue) break;
    cont = { cmcontinue: d.continue.cmcontinue };
  }
  const pages = {};
  for (let i = 0; i < titles.length; i += 20) {
    const d = await api({
      action: "query",
      prop: "revisions",
      rvprop: "content",
      rvslots: "main",
      titles: titles.slice(i, i + 20).join("|"),
    });
    for (const p of d.query.pages) if (p.revisions) pages[p.title] = p.revisions[0].slots.main.content;
    if (i % 400 === 0) console.log(`  ${i} of ${titles.length}`);
    await sleep(2000);
  }
  fs.mkdirSync(CACHE, { recursive: true });
  fs.writeFileSync(PAGES, JSON.stringify(pages));
  return pages;
}

const pages = process.argv.includes("--refresh") || !fs.existsSync(PAGES) ? await download() : JSON.parse(fs.readFileSync(PAGES, "utf8"));
console.log(`${Object.keys(pages).length} articles`);

// First pass: which clubs were in the Premier League each season, for tables with no league column.
const plClubs = new Set();
for (const text of Object.values(pages)) {
  try {
    for (const s of premierLeagueSeasons(text) ?? []) plClubs.add(`${s.club}|${s.season}`);
  } catch {
    // An article we can't read: skipped in the second pass too.
  }
}

// Second pass: each player's totals.
const players = [];
for (const [title, text] of Object.entries(pages)) {
  let seasons;
  try {
    seasons = premierLeagueSeasons(text, plClubs);
  } catch {
    continue;
  }
  if (!seasons?.length) continue;
  const games = seasons.reduce((n, s) => n + s.apps, 0);
  if (games < MIN_GAMES) continue;
  players.push({
    id: title,
    name: title.replace(/\s*\((?:[^)]*footballer[^)]*|[^)]*born[^)]*)\)$/, ""),
    born: title.match(/born (\d{4})/)?.[1] ?? null,
    goals: seasons.reduce((n, s) => n + s.goals, 0),
    games,
    titles: premierLeagueTitles(text)?.length ?? 0,
    clubs: new Set(seasons.map((s) => s.club)).size,
    seasons: new Set(seasons.map((s) => s.season)).size,
    // Unknown (null) when the table doesn't have them: those players sit out rounds that use them.
    ...careerTotals(text),
    ...internationals(text),
    // No Honours section: no honours.
    ...Object.fromEntries(Object.entries(HONOURS).map(([key, name]) => [key, honours(text, name)?.length ?? 0])),
  });
}
// Two players with the same name: say which is which by their birth year (from the article's title).
const byName = Map.groupBy(players, (p) => p.name);
for (const same of byName.values()) if (same.length > 1) for (const p of same) if (p.born) p.name = `${p.name} (born ${p.born})`;
players.sort((a, b) => b.games - a.games || a.name.localeCompare(b.name));
console.log(`${players.length} players with ${MIN_GAMES}+ games`);

// ── Questions: what to get the most of, what's limited, and the limit. Daily: a team of 5 under a shared limit;
// with friends: one player under a limit. Each with its best possible answer, worked out exactly.
// The stats, in the order players.json stores them: keep in step with STAT_KEYS in src/games/offside/settings.ts.
const STATS = [
  "goals",
  "games",
  "titles",
  "clubs",
  "seasons",
  "europe",
  "europeGoals",
  "careerGoals",
  "caps",
  "intlGoals",
  "clTitles",
  "faCups",
  "leagueCups",
  "goldenBoots",
  "pfa",
];
for (const p of players) {
  p.europe = p.europeApps;
  delete p.europeApps;
}

// Many articles lump European games in with "Other". For those players, add them up from the club-season articles their
// article links to ("2009–10 Everton F.C. season"), but only when every season can be read. Downloaded once and cached
// (null for a season with no article); --refresh downloads them again.
const unknownEurope = players.filter((p) => p.europe == null);
const seasonPages =
  !process.argv.includes("--refresh") && fs.existsSync(SEASON_PAGES) ? JSON.parse(fs.readFileSync(SEASON_PAGES, "utf8")) : {};
const toFetch = [...new Set(unknownEurope.flatMap((p) => seasonLinks(pages[p.id])))].filter((t) => !(t in seasonPages));
if (toFetch.length) console.log(`Downloading ${toFetch.length} season articles`);
for (let i = 0; i < toFetch.length; i += 20) {
  const batch = toFetch.slice(i, i + 20);
  const d = await api({ action: "query", prop: "revisions", rvprop: "content", rvslots: "main", redirects: "1", titles: batch.join("|") });
  // Asked-for title → the article's own title, through spelling fixes and redirects.
  const to = new Map([...(d.query.normalized ?? []), ...(d.query.redirects ?? [])].map((r) => [r.from, r.to]));
  const found = new Map(d.query.pages.filter((p) => p.revisions).map((p) => [p.title, p.revisions[0].slots.main.content]));
  for (const t of batch) {
    let title = t;
    while (to.has(title)) title = to.get(title);
    seasonPages[t] = found.get(title) ?? null;
  }
  if (i % 400 === 0) {
    console.log(`  ${i} of ${toFetch.length}`);
    fs.writeFileSync(SEASON_PAGES, JSON.stringify(seasonPages));
  }
  await sleep(2000);
}
if (toFetch.length) fs.writeFileSync(SEASON_PAGES, JSON.stringify(seasonPages));
let filled = 0;
for (const p of unknownEurope) {
  const name = p.id.replace(/\s*\(.*\)$/, "");
  let apps = 0;
  let goals = 0;
  const links = seasonLinks(pages[p.id]);
  let readable = links.length > 0;
  for (const link of links) {
    // No article: a club too small to have one, so not in Europe.
    if (!seasonPages[link]) continue;
    const e = seasonEurope(seasonPages[link], p.id, name);
    if (!e) {
      readable = false;
      break;
    }
    apps += e.apps;
    goals += e.goals;
  }
  if (!readable) continue;
  p.europe = apps;
  p.europeGoals ??= goals;
  filled++;
}
console.log(`European games from season articles: ${filled} of ${unknownEurope.length} players`);
const DAILY = [
  ["goals", "titles", [0, 1, 2, 3, 4, 5, 6]],
  ["games", "titles", [0, 1, 2, 3, 4, 5, 6]],
  ["goals", "games", [600, 800, 1000, 1200]],
  ["games", "clubs", [5, 6, 7, 8]],
  ["goals", "caps", [25, 50, 100, 200]],
  ["goals", "europe", [50, 100, 200]],
  ["europe", "titles", [0, 1, 2]],
  ["caps", "titles", [0, 1, 2]],
  ["careerGoals", "goals", [50, 100, 200]],
  ["goals", "goldenBoots", [0, 1]],
  ["faCups", "titles", [0, 1, 2]],
  ["clTitles", "titles", [0, 1, 2]],
  ["leagueCups", "titles", [0, 1]],
  ["seasons", "titles", [0, 1]],
];
const FRIENDS = [
  ["goals", "titles", [0, 1, 2]],
  ["games", "titles", [0, 1]],
  ["goals", "games", [50, 75, 100, 150, 300, 400]],
  ["games", "clubs", [1, 4]],
  // One player at a time also suits a few that would be dull for a team: one-club scorers, defenders who never scored,
  // and squad players with a cupboard of medals.
  ["goals", "clubs", [1, 2]],
  ["games", "goals", [0, 55]],
  ["titles", "games", [50, 100, 150, 250, 350, 400, 500]],
  ["goals", "caps", [0, 1, 5, 20]],
  ["goals", "europe", [0, 20, 40, 50]],
  ["europe", "titles", [0]],
  ["caps", "titles", [0]],
  ["careerGoals", "goals", [10, 25, 50, 75]],
  ["goals", "goldenBoots", [0]],
  ["faCups", "titles", [0]],
  ["clTitles", "titles", [0]],
  ["leagueCups", "titles", [0]],
  ["seasons", "titles", [0]],
  ["goals", "pfa", [0]],
];

/** The best team of `size` under the limit: most `most`, with the total `limited` at most `limit`. Exact (by DP). */
function bestTeam(most, limited, limit, size) {
  const pool = players.filter((p) => p[most] != null && p[limited] != null && p[limited] <= limit);
  // best[k][b] = { score, picks } for k players using exactly b of the limit.
  let best = Array.from({ length: size + 1 }, () => Array.from({ length: limit + 1 }, () => null));
  best[0][0] = { score: 0, picks: [] };
  for (const p of pool) {
    const next = best.map((row) => row.slice());
    for (let k = 0; k < size; k++)
      for (let b = 0; b + p[limited] <= limit; b++) {
        const cur = best[k][b];
        if (!cur) continue;
        const nb = b + p[limited];
        const score = cur.score + p[most];
        if (!next[k + 1][nb] || next[k + 1][nb].score < score) next[k + 1][nb] = { score, picks: [...cur.picks, p.id] };
      }
    best = next;
  }
  return best[size].filter(Boolean).reduce((a, b) => (b.score > a.score ? b : a));
}

// A bigger limit that doesn't change the best answer is the same question twice, so it's skipped.
const questions = { daily: [], friends: [] };
for (const [most, limited, limits] of DAILY) {
  let last = null;
  for (const limit of limits) {
    const { score, picks } = bestTeam(most, limited, limit, TEAM);
    if (score === last) continue;
    last = score;
    questions.daily.push({ id: `${most}-${limited}-${limit}`, most, limited, limit, best: picks, bestScore: score });
  }
}
for (const [most, limited, limits] of FRIENDS) {
  let last = null;
  for (const limit of limits) {
    const p = players
      .filter((q) => q[most] != null && q[limited] != null && q[limited] <= limit)
      .reduce((a, b) => (b[most] > a[most] ? b : a));
    if (p[most] === last) continue;
    last = p[most];
    questions.friends.push({ id: `${most}-${limited}-${limit}`, most, limited, limit, best: [p.id], bestScore: p[most] });
  }
}
for (const q of [...questions.daily, ...questions.friends].slice(0, 99))
  console.log(
    `${q.id.padEnd(18)} best ${String(q.bestScore).padStart(5)}: ${q.best.map((id) => players.find((p) => p.id === id).name).join(", ")}`,
  );

fs.mkdirSync(OUT, { recursive: true });
// Compact: [id, name, ...STATS]; the name is left out (null) when it's the same as the id, and a stat is null when the
// article doesn't give it.
fs.writeFileSync(
  path.join(OUT, "players.json"),
  JSON.stringify(players.map((p) => [p.id, p.name === p.id ? null : p.name, ...STATS.map((s) => p[s])])),
);
fs.writeFileSync(path.join(OUT, "questions.json"), JSON.stringify(questions, null, 1));
console.log("Wrote players.json and questions.json");
