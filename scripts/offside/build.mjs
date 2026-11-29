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
  LEAGUES_ABROAD,
  birthMonthDay,
  birthYear,
  careerTotals,
  clubSpells,
  honourCount,
  heightCm,
  honours,
  internationals,
  lineup,
  matches,
  nations,
  playerOfTheMonth,
  positions,
  premierLeagueSeasons,
  premierLeagueTitles,
  seasonEurope,
  seasonInPremierLeague,
  seasonLeague,
  seasonName,
  seasonLinks,
  teamOfTheYear,
} from "./parse.mjs";
import { FIRST_SEASON as TM_FIRST, downloadTransfermarkt, transfermarktStats } from "./transfermarkt.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const CACHE = path.join(HERE, ".cache");
const PAGES = path.join(CACHE, "wikipedia-pages.json");
const SEASON_PAGES = path.join(CACHE, "season-pages.json");
const AWARD_PAGES = path.join(CACHE, "award-pages.json");
const WORLD_CUP_PAGES = path.join(CACHE, "world-cup-pages.json");
/** The award lists: Player of the Month, and the PFA Team of the Year, one article per decade. */
const POTM = "Premier League Player of the Month";
const TOTY = [
  "PFA Team of the Year (1990s)",
  "PFA Team of the Year (2000s)",
  "PFA Team of the Year (2010s)",
  "PFA Team of the Year (2020s)",
];
const OUT = path.join(HERE, "../../src/games/offside/data");
const API = "https://en.wikipedia.org/w/api.php";
const AGENT = "yakpack-data-build/1.0 (https://yakpack.fun)";
/**
 * Players with fewer Premier League games than this are left out, so the search isn't full of one-game loanees, unless
 * they're famous: at least FAMOUS_VIEWS views of their English Wikipedia article on a typical day (the median of the last
 * 60 days), like Henrik Larsson or Gonzalo Higuaín. Not players at a Premier League club this season: they're new, often in
 * the news for now, and will pass MIN_GAMES soon enough.
 */
const MIN_GAMES = 20;
const FAMOUS_VIEWS = 500;
const VIEWS = path.join(CACHE, "page-views.json");
const TEAM = 5;
/** The nations a player can be from, and the filters a round can have instead of a limit (see filters.ts). */
const NATIONS = JSON.parse(fs.readFileSync(path.join(HERE, "../../src/games/offside/nations.json"), "utf8"));
const FILTERS = JSON.parse(fs.readFileSync(path.join(HERE, "../../src/games/offside/filters.json"), "utf8"));

/**
 * What a player is, for rounds with a filter ("Spanish players only"), kept compact: n nations, p positions (G, D, M, F),
 * b the year they were born, h height in cm, s their first and last Premier League seasons, d the decades they played in
 * the Premier League (a bit each from the 1990s), w and e the years they won the World Cup and the Euros (wf and ws, the
 * World Cup finals and semi-finals they played in, are added later from the match line-ups), bd the day they were born
 * (1024 for 24 October), and y their Premier League seasons (added at the end: see `seasonRows`). Left out when
 * the article doesn't say (nations, positions, birth year, height): the player then sits out rounds that need it.
 */
function traits(text, seasons) {
  const years = seasons.filter((s) => s.apps > 0).map((s) => s.season);
  const t = {
    n: nations(text, NATIONS),
    p: positions(text),
    b: birthYear(text),
    bd: birthMonthDay(text),
    h: heightCm(text),
    s: [Math.min(...years), Math.max(...years)],
    d: years.reduce((bits, y) => bits | (1 << Math.max(0, Math.floor((y - 1990) / 10))), 0),
    w: honours(text, /FIFA World Cup/) ?? [],
    e: honours(text, /(?:UEFA )?(?:European Championship|Euro \d{4})/) ?? [],
  };
  return Object.fromEntries(Object.entries(t).filter(([, v]) => v != null && v !== "" && !(Array.isArray(v) && !v.length)));
}

/** Keep in step with `fits` in src/games/offside/filters.ts (data.test.ts checks every best answer with it). */
function fits(t, f) {
  if (f.trait === "nation") return !!t.n?.includes(f.is);
  if (f.trait === "position") return !!t.p?.includes(f.is);
  const between = (v) => v != null && v >= (f.from ?? -Infinity) && v < (f.to ?? Infinity);
  if (f.trait === "born") return between(t.b);
  if (f.trait === "height") return between(t.h == null ? null : Math.round(t.h / 2.54));
  if (f.trait === "played") return [0, 1, 2, 3, 4].some((i) => t.d & (1 << i) && between(1990 + 10 * i));
  if (f.trait === "worldCup") return !!t.w?.length;
  if (f.trait === "euros") return !!t.e?.length;
  if (f.trait === "worldCupFinal") return !!t.wf?.length;
  if (f.trait === "worldCupSemi") return !!(t.ws?.length || t.wf?.length);
  throw new Error(`Unknown filter ${f.id}`);
}
/** Whether the article says enough for the filter: a player who isn't known sits out its rounds. */
const knowsTrait = (t, f) => ({ nation: !!t.n, position: !!t.p, born: t.b != null, height: t.h != null })[f.trait] ?? true;

/**
 * A player's Premier League seasons, one row per season and club ({ season, club, apps, goals }), with two rows for the same
 * club in one season (a loan back) added together. Only seasons they played in.
 */
function seasonRows(seasons) {
  const by = new Map();
  for (const s of seasons) {
    if (!s.apps) continue;
    const key = `${s.season}|${s.club}`;
    const row = by.get(key) ?? { season: s.season, club: s.club, apps: 0, goals: 0 };
    row.apps += s.apps;
    row.goals += s.goals;
    by.set(key, row);
  }
  return [...by.values()].sort((a, b) => a.season - b.season || a.club.localeCompare(b.club));
}

/** Goals in each season (all clubs together). */
const goalsBySeason = (rows) => {
  const by = new Map();
  for (const r of rows) by.set(r.season, (by.get(r.season) ?? 0) + r.goals);
  return [...by.values()];
};

/** How old a player was when a season started (1 August), from their birth year and day (1 January if unknown). */
const ageAt = (t, season) => season - t.b - ((t.bd ?? 101) > 801 ? 1 : 0);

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

// Second pass: each player's totals. Those under MIN_GAMES wait in `short` until we know who's famous.
const players = [];
const short = [];
for (const [title, text] of Object.entries(pages)) {
  let seasons;
  try {
    seasons = premierLeagueSeasons(text, plClubs);
  } catch {
    continue;
  }
  if (!seasons?.length) continue;
  const games = seasons.reduce((n, s) => n + s.apps, 0);
  (games < MIN_GAMES ? short : players).push({
    lastSeason: Math.max(...seasons.map((s) => s.season)),
    id: title,
    name: title.replace(/\s*\((?:[^)]*footballer[^)]*|[^)]*born[^)]*)\)$/, ""),
    born: title.match(/born (\d{4})/)?.[1] ?? null,
    goals: seasons.reduce((n, s) => n + s.goals, 0),
    games,
    titles: premierLeagueTitles(text)?.length ?? 0,
    // Unknown when the table leaves out the club.
    clubs: seasons.some((s) => !s.club) ? null : new Set(seasons.map((s) => s.club)).size,
    seasons: new Set(seasons.map((s) => s.season)).size,
    // Unknown (null) when the table doesn't have them: those players sit out rounds that use them.
    ...careerTotals(text),
    ...internationals(text),
    // No Honours section: no honours.
    ...Object.fromEntries(Object.entries(HONOURS).map(([key, name]) => [key, honours(text, name)?.length ?? 0])),
    titlesAbroad: honourCount(text, LEAGUES_ABROAD) ?? 0,
    traits: traits(text, seasons),
    rows: seasonRows(seasons),
    titleYears: premierLeagueTitles(text) ?? [],
  });
}
// Famous players with fewer than MIN_GAMES games: their articles' page views, from Wikipedia's API (60 days at a time, 50
// articles a request; free). Cached; --refresh asks again.
const views = !process.argv.includes("--refresh") && fs.existsSync(VIEWS) ? JSON.parse(fs.readFileSync(VIEWS, "utf8")) : {};
const toAsk = short.filter((p) => p.games > 0 && !(p.id in views)).map((p) => p.id);
if (toAsk.length) console.log(`Page views for ${toAsk.length} players with under ${MIN_GAMES} games`);
for (let i = 0; i < toAsk.length; i += 50) {
  let params = { action: "query", prop: "pageviews", pvipdays: "60", titles: toAsk.slice(i, i + 50).join("|") };
  for (let page = 0; page < 20; page++) {
    const d = await api(params);
    for (const pg of d.query?.pages ?? []) {
      if (!pg.pageviews) continue;
      const days = Object.values(pg.pageviews)
        .map((v) => v ?? 0)
        .sort((a, b) => a - b);
      views[pg.title] = days[Math.floor(days.length / 2)] ?? 0;
    }
    if (!d.continue) break;
    params = { ...params, ...d.continue };
    await sleep(1000);
  }
  await sleep(1000);
}
if (toAsk.length) fs.writeFileSync(VIEWS, JSON.stringify(views));
const thisSeason = Math.max(...[...plClubs].map((c) => Number(c.split("|").at(-1))));
const famous = short.filter((p) => p.games > 0 && p.lastSeason < thisSeason && (views[p.id] ?? 0) >= FAMOUS_VIEWS);
players.push(...famous);
console.log(`Famous players with under ${MIN_GAMES} games: ${famous.length} (${famous.map((p) => p.name).join(", ")})`);

// Club-season articles ("2009–10 Everton F.C. season"), downloaded once and cached (null for a season with no article);
// --refresh downloads them again.
const seasonPages =
  !process.argv.includes("--refresh") && fs.existsSync(SEASON_PAGES) ? JSON.parse(fs.readFileSync(SEASON_PAGES, "utf8")) : {};
async function fetchSeasons(titles) {
  const toFetch = [...new Set(titles)].filter((t) => !(t in seasonPages));
  if (toFetch.length) console.log(`Downloading ${toFetch.length} season articles`);
  for (let i = 0; i < toFetch.length; i += 20) {
    const batch = toFetch.slice(i, i + 20);
    const d = await api({
      action: "query",
      prop: "revisions",
      rvprop: "content",
      rvslots: "main",
      redirects: "1",
      titles: batch.join("|"),
    });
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
}

// Articles with no statistics table we can read: their Premier League games and goals from the club-season articles of
// each club in their infobox, for the seasons that club was in the Premier League. Only when every one of those seasons
// can be read, and the games add up to the infobox's league games for each spell (within a few: the infobox and the
// season articles are kept up by different people). Their career totals and European games stay unknown.
const known = new Set(players.map((p) => p.id));
const candidates = [];
for (const [title, text] of Object.entries(pages)) {
  if (known.has(title)) continue;
  let rows;
  try {
    rows = premierLeagueSeasons(text, plClubs);
  } catch {
    rows = null;
  }
  if (rows?.length) continue;
  // Each spell's seasons at a Premier League club: from the season before it started (a January move) to its last.
  const spells = clubSpells(text).map((s) => ({
    ...s,
    seasons: Array.from({ length: s.to - s.from + 2 }, (_, k) => s.from - 1 + k).filter((y) => y >= 1992 && plClubs.has(`${s.club}|${y}`)),
  }));
  if (spells.some((s) => s.seasons.length)) candidates.push({ title, text, spells });
}
await fetchSeasons(candidates.flatMap((c) => c.spells.flatMap((s) => s.seasons.map((y) => `${seasonName(y)} ${s.link} season`))));
let added = 0;
for (const { title, text, spells } of candidates) {
  const name = title.replace(/\s*\(.*\)$/, "");
  const seasons = [];
  let ok = true;
  for (const s of spells) {
    let apps = 0;
    for (const y of s.seasons) {
      const article = seasonPages[`${seasonName(y)} ${s.link} season`];
      if (!article) {
        ok = false;
        break;
      }
      if (!seasonInPremierLeague(article)) continue;
      const league = seasonLeague(article, title, name);
      // Not in the season's table: fine at either end of a spell (they'd left, or not yet arrived), not in the middle.
      if (!league) {
        if (y === s.from - 1 || y === s.from || y === s.to) continue;
        ok = false;
        break;
      }
      apps += league.apps;
      if (league.apps) seasons.push({ season: y, club: s.club, ...league });
    }
    // Check against the infobox: the same, give or take, for a spell all in the Premier League; no more for one that wasn't.
    const allIn = s.from >= 1992 && s.seasons.length >= s.to - s.from;
    if (ok && s.apps != null && (allIn ? Math.abs(apps - s.apps) > Math.max(2, s.apps * 0.05) : apps > s.apps + 2)) ok = false;
    if (!ok) break;
  }
  const games = seasons.reduce((n, s) => n + s.apps, 0);
  if (!ok || games < MIN_GAMES) continue;
  players.push({
    id: title,
    name: title.replace(/\s*\((?:[^)]*footballer[^)]*|[^)]*born[^)]*)\)$/, ""),
    born: title.match(/born (\d{4})/)?.[1] ?? null,
    goals: seasons.reduce((n, s) => n + s.goals, 0),
    games,
    titles: premierLeagueTitles(text)?.length ?? 0,
    // Unknown when the table leaves out the club.
    clubs: seasons.some((s) => !s.club) ? null : new Set(seasons.map((s) => s.club)).size,
    seasons: new Set(seasons.map((s) => s.season)).size,
    europeApps: null,
    europeGoals: null,
    careerApps: null,
    careerGoals: null,
    ...internationals(text),
    ...Object.fromEntries(Object.entries(HONOURS).map(([key, name]) => [key, honours(text, name)?.length ?? 0])),
    titlesAbroad: honourCount(text, LEAGUES_ABROAD) ?? 0,
    traits: traits(text, seasons),
    rows: seasonRows(seasons),
    titleYears: premierLeagueTitles(text) ?? [],
  });
  added++;
}
console.log(`From club-season articles: ${added} more players (of ${candidates.length} without a readable table)`);

// Two players with the same name: say which is which by their birth year (from the article's title).
const byName = Map.groupBy(players, (p) => p.name);
for (const same of byName.values()) if (same.length > 1) for (const p of same) if (p.born) p.name = `${p.name} (born ${p.born})`;
players.sort((a, b) => b.games - a.games || a.name.localeCompare(b.name));
console.log(`${players.length} players`);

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
  "careerApps",
  "titlesAbroad",
  "potm",
  "toty",
  "tenGoalSeasons",
  "bestSeason",
  "assists",
  "yellows",
  "fees",
  "peakValue",
];
for (const p of players) {
  const goals = goalsBySeason(p.rows);
  p.tenGoalSeasons = goals.filter((g) => g >= 10).length;
  p.bestSeason = Math.max(0, ...goals);
  p.europe = p.europeApps;
  delete p.europeApps;
}

// Many articles lump European games in with "Other". For those players, add them up from the club-season articles their
// article links to ("2009–10 Everton F.C. season"), but only when every season can be read. Downloaded once and cached
// (null for a season with no article); --refresh downloads them again.
const unknownEurope = players.filter((p) => p.europe == null);
await fetchSeasons(unknownEurope.flatMap((p) => seasonLinks(pages[p.id])));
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

// A career total with fewer games than the Premier League alone is a table we've misread.
for (const p of players) if (p.careerApps != null && p.careerApps < p.games) p.careerApps = null;

// Assists and yellow cards (Premier League, 2012–13 to 2025–26), transfer fees and peak market value, from
// transfermarkt-datasets (transfermarkt.mjs). Its assists and cards start in 2012–13, so they're known only for players
// who started here then or later (whole careers, up to 2025–26): anyone else sits out those rounds, which say so
// ("Starting from 2012–13"). Fees and value are unknown unless they're matched.
const TRANSFERMARKT = path.join(CACHE, "transfermarkt");
await downloadTransfermarkt(TRANSFERMARKT, process.argv.includes("--refresh"));
const tm = transfermarktStats(TRANSFERMARKT, players);
for (const p of players) {
  const s = tm.stats.get(p.id);
  const started = Math.min(...p.rows.map((r) => r.season)) >= TM_FIRST;
  p.assists = s && started ? s.assists : null;
  p.yellows = s && started ? s.yellows : null;
  p.fees = s?.fees ?? null;
  p.peakValue = s?.peakValue ?? null;
}
console.log(`Transfermarkt, matched loosely (check by eye):\n  ${tm.loose.join("\n  ")}`);
console.log(
  `Transfermarkt: ${tm.stats.size} players matched; not matched, though they played here since 2012–13: ${tm.unmatched.map((u) => u.id).join(", ")}`,
);

// Player of the Month awards and PFA Team of the Year picks, counted from Wikipedia's lists of winners. The lists link a
// winner by any name that leads to their article, so names that aren't a player's title are looked up (redirects).
async function fetchPages(titles) {
  const out = {};
  for (let i = 0; i < titles.length; i += 20) {
    const batch = titles.slice(i, i + 20);
    const d = await api({
      action: "query",
      prop: "revisions",
      rvprop: "content",
      rvslots: "main",
      redirects: "1",
      titles: batch.join("|"),
    });
    const to = new Map([...(d.query.normalized ?? []), ...(d.query.redirects ?? [])].map((r) => [r.from, r.to]));
    const found = new Map(d.query.pages.map((p) => [p.title, p.revisions?.[0].slots.main.content ?? null]));
    for (const t of batch) {
      let title = t;
      while (to.has(title)) title = to.get(title);
      out[t] = { title, text: found.get(title) ?? null };
    }
    await sleep(2000);
  }
  return out;
}
const awardPages =
  !process.argv.includes("--refresh") && fs.existsSync(AWARD_PAGES) ? JSON.parse(fs.readFileSync(AWARD_PAGES, "utf8")) : null;
const lists = awardPages?.lists ?? Object.fromEntries(Object.entries(await fetchPages([POTM, ...TOTY])).map(([t, p]) => [t, p.text]));
const winners = { potm: playerOfTheMonth(lists[POTM]), toty: TOTY.flatMap((t) => teamOfTheYear(lists[t])) };
const ids = new Set(players.map((p) => p.id));
const unmatched = [...new Set(Object.values(winners).flat())].filter((t) => !ids.has(t));
const aliases = { ...awardPages?.aliases };
const toLook = unmatched.filter((t) => !(t in aliases));
if (toLook.length) for (const [t, p] of Object.entries(await fetchPages(toLook))) aliases[t] = p.title;
fs.writeFileSync(AWARD_PAGES, JSON.stringify({ lists, aliases }));
for (const p of players) {
  p.potm = 0;
  p.toty = 0;
}
const byId = new Map(players.map((p) => [p.id, p]));
for (const [stat, list] of Object.entries(winners)) {
  const missed = [];
  for (const t of list) {
    const p = byId.get(t) ?? byId.get(aliases[t]);
    if (p) p[stat]++;
    else missed.push(t);
  }
  console.log(
    `${stat}: ${list.length} awards, ${missed.length} to players not in the game${missed.length ? ` (${missed.join(", ")})` : ""}`,
  );
}
// The World Cup finals and semi-finals each player played in (started, or came on), from the line-ups in Wikipedia's
// "2018 FIFA World Cup final" and "2018 FIFA World Cup knockout stage" articles, or a semi-final's own article when it
// has one. From 1982: no one from an earlier World Cup played in the Premier League. Line-ups link players by any name
// that leads to their article, so those that aren't a player's title are looked up (redirects). Cached; --refresh asks again.
const cupYears = [];
for (let y = 1982; y <= thisSeason + 1; y += 4) cupYears.push(y);
const cupCache =
  !process.argv.includes("--refresh") && fs.existsSync(WORLD_CUP_PAGES)
    ? JSON.parse(fs.readFileSync(WORLD_CUP_PAGES, "utf8"))
    : { pages: {}, aliases: {} };
async function cupPages(titles) {
  const toFetch = titles.filter((t) => !(t in cupCache.pages));
  if (toFetch.length) for (const [t, p] of Object.entries(await fetchPages(toFetch))) cupCache.pages[t] = p.text;
  return titles.map((t) => cupCache.pages[t]);
}
const finals = await cupPages(cupYears.map((y) => `${y} FIFA World Cup final`));
const knockouts = await cupPages(cupYears.map((y) => `${y} FIFA World Cup knockout stage`));
const semis = cupYears.map((_, i) => (knockouts[i] ? matches(knockouts[i], /Semi-?finals?/) : []));
// A semi-final with its own article ("Brazil v Germany (2014 FIFA World Cup)") has its line-ups there.
const own = semis.flat().filter((m) => m.main && lineup(m.text).length < 22);
const ownTexts = await cupPages(own.map((m) => m.main));
const played = { wf: [], ws: [] }; // [year, linked title]
cupYears.forEach((y, i) => {
  if (finals[i]) for (const t of lineup(finals[i])) played.wf.push([y, t]);
  for (const m of semis[i]) {
    const text = own.includes(m) ? ownTexts[own.indexOf(m)] : m.text;
    for (const t of lineup(text ?? "")) played.ws.push([y, t]);
  }
});
const cupLinks = [...new Set([...played.wf, ...played.ws].map(([, t]) => t))];
const cupToLook = cupLinks.filter((t) => !byId.has(t) && !(t in cupCache.aliases));
if (cupToLook.length) for (const [t, p] of Object.entries(await fetchPages(cupToLook))) cupCache.aliases[t] = p.title;
fs.writeFileSync(WORLD_CUP_PAGES, JSON.stringify(cupCache));
for (const [key, list] of Object.entries(played)) {
  const games = cupYears.filter((y) => list.some(([x]) => x === y)).length;
  let matched = 0;
  for (const [y, t] of list) {
    const p = byId.get(t) ?? byId.get(cupCache.aliases[t]);
    if (!p) continue;
    matched++;
    p.traits[key] = [...new Set([...(p.traits[key] ?? []), y])].sort();
  }
  console.log(`${key}: ${list.length} appearances in ${games} World Cups, ${matched} by players in the game`);
}

// Each season's champions, from the players' Honours sections: the club most of that season's title winners played
// for. The season under way has none yet.
const champions = {};
for (let y = 1992; y < thisSeason; y++) {
  const votes = new Map();
  for (const p of players)
    if (p.titleYears.includes(y)) for (const r of p.rows) if (r.season === y) votes.set(r.club, (votes.get(r.club) ?? 0) + 1);
  const [club, n] = [...votes].reduce((a, b) => (b[1] > a[1] ? b : a), ["", 0]);
  if (n < 5) throw new Error(`No champions for ${seasonName(y)}`);
  champions[y] = club;
}
console.log(
  `Champions: ${Object.entries(champions)
    .map(([y, c]) => `${y} ${c}`)
    .join(", ")}`,
);

/**
 * Rounds that count only some seasons ("2014–15 only", "Man Utd, 2004–05 to 2009–10", "Before turning 21", "Title-winning
 * seasons only"): a player's rows in it. Keep in step with `windowRows` in src/games/offside/filters.ts.
 */
function windowRows(p, f) {
  if (f.trait === "window")
    return p.rows.filter((r) => r.season >= (f.from ?? 0) && r.season < (f.to ?? Infinity) && (!f.club || r.club === f.club));
  if (f.trait === "age")
    return p.traits.b == null
      ? []
      : p.rows.filter((r) => ageAt(p.traits, r.season) >= (f.from ?? 0) && ageAt(p.traits, r.season) < (f.to ?? 99));
  if (f.trait === "titleSeasons") return p.rows.filter((r) => champions[r.season] === r.club);
  return null;
}
const isWindow = (f) => ["window", "age", "titleSeasons"].includes(f.trait);
for (const f of FILTERS.filter((f) => f.club))
  if (!players.some((p) => p.rows.some((r) => r.club === f.club))) throw new Error(`No club ${f.club}`);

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
  ["careerApps", "games", [400, 750]],
  ["careerApps", "titles", [0]],
  ["titlesAbroad", "titles", [0]],
  ["titlesAbroad", "games", [250]],
  ["potm", "titles", [0, 2]],
  ["goals", "potm", [0, 1, 2]],
  ["toty", "titles", [0, 2]],
  ["games", "toty", [0, 1]],
  ["tenGoalSeasons", "titles", [0, 1]],
  ["bestSeason", "titles", [0, 1]],
  // Assists and yellow cards are only known for players who started here from 2012–13, so they're never the limit (most
  // players would sit out).
  ["intlGoals", "titles", [0, 1, 2]],
  ["intlGoals", "goals", [25, 50, 100]],
  ["europeGoals", "titles", [0, 1, 2]],
  ["caps", "goals", [10, 25, 50]],
  ["seasons", "clubs", [5, 6]],
  ["clubs", "titles", [0, 1]],
  ["assists", "titles", [0, 1, 2]],
  ["assists", "goals", [25, 50, 100]],
  ["yellows", "titles", [0, 1]],
  ["yellows", "goals", [5, 10, 20]],
  ["fees", "titles", [0, 1, 2]],
  ["fees", "goals", [25, 50, 100]],
  ["peakValue", "titles", [0, 1]],
  ["peakValue", "games", [150, 300]],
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
  ["careerApps", "games", [50, 100, 200]],
  ["careerApps", "titles", [0]],
  ["titlesAbroad", "titles", [0]],
  ["titlesAbroad", "games", [50, 100]],
  ["potm", "titles", [0]],
  ["potm", "goals", [25, 50]],
  ["goals", "potm", [0]],
  ["toty", "titles", [0, 1]],
  ["toty", "goals", [10, 25]],
  ["games", "toty", [0]],
  ["tenGoalSeasons", "titles", [0]],
  ["bestSeason", "titles", [0]],
  ["intlGoals", "titles", [0, 1]],
  ["intlGoals", "goals", [5, 20]],
  ["europeGoals", "titles", [0]],
  ["caps", "goals", [0, 5]],
  ["seasons", "clubs", [1]],
  ["clubs", "titles", [0, 1]],
  ["assists", "titles", [0, 1]],
  ["assists", "goals", [10, 25]],
  ["yellows", "titles", [0]],
  ["yellows", "goals", [0, 3]],
  ["fees", "titles", [0, 1]],
  ["fees", "goals", [5, 20]],
  ["peakValue", "titles", [0]],
  ["peakValue", "games", [30, 75]],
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

// Rounds with a filter instead of a limit ("most goals, Spanish players only"): the best answer is simply the top of the
// filtered list. Anyone can be picked (a pick that doesn't fit scores nothing), but only players the article says enough
// about. A filter that doesn't change the best answer, or leaves too few players to choose from, is skipped.
const NATIONS_BIG = ["english", "scottish", "welsh", "irish", "french", "dutch", "spanish", "brazilian", "german", "portuguese"];
const NATIONS_MORE = ["argentine", "belgian", "norwegian", "danish", "nigerian", "italian", "swedish"];
const BORN = ["born-before-1970", "born-1970s", "born-1980s", "born-1990s", "born-2000s"];
// Rounds that count only some seasons: single seasons (goals only: too many players play all 38 games), 3, 5 and 10
// seasons, a big club's era, by age, and title-winning seasons.
const SINGLE_SEASONS = FILTERS.filter((f) => f.trait === "window" && f.to - f.from === 1).map((f) => f.id);
// A club's whole Premier League history ("Everton only"), for the most goals or appearances there.
const CLUBS_ALL = FILTERS.filter((f) => f.trait === "window" && f.club && f.from == null).map((f) => f.id);
const SPANS = FILTERS.filter(
  (f) => (f.trait === "window" && f.from != null && f.to - f.from > 1) || f.trait === "age" || f.trait === "titleSeasons",
).map((f) => f.id);
const BEST_SEASON = [...NATIONS_BIG, "defenders", "midfielders", "under-5ft8", "born-1990s"];
const DAILY_ONLY = [
  ["goals", [...SINGLE_SEASONS, ...SPANS, ...CLUBS_ALL]],
  ["games", [...SPANS, ...CLUBS_ALL]],
  ["bestSeason", BEST_SEASON],
  [
    "goals",
    [
      ...NATIONS_BIG,
      ...NATIONS_MORE,
      "defenders",
      "midfielders",
      ...BORN,
      "under-5ft8",
      "6ft3-or-taller",
      "played-1990s",
      "played-2020s",
      "world-cup-winners",
      "world-cup-final",
      "world-cup-semi",
      "euros-winners",
    ],
  ],
  [
    "games",
    [
      ...NATIONS_BIG,
      "goalkeepers",
      "forwards",
      "born-1990s",
      "under-5ft8",
      "played-2020s",
      "world-cup-winners",
      "world-cup-final",
      "world-cup-semi",
    ],
  ],
];
const FRIENDS_ONLY = [
  ["goals", [...SINGLE_SEASONS, ...SPANS, ...CLUBS_ALL]],
  ["games", [...SPANS, ...CLUBS_ALL]],
  ["bestSeason", BEST_SEASON],
  [
    "goals",
    [
      ...NATIONS_BIG,
      ...NATIONS_MORE,
      "defenders",
      "midfielders",
      ...BORN,
      "under-5ft8",
      "6ft3-or-taller",
      "played-1990s",
      "played-2000s",
      "played-2010s",
      "played-2020s",
      "world-cup-winners",
      "world-cup-final",
      "world-cup-semi",
      "euros-winners",
    ],
  ],
  [
    "games",
    [
      ...NATIONS_BIG,
      "goalkeepers",
      "forwards",
      "born-1990s",
      "born-2000s",
      "under-5ft8",
      "played-2020s",
      "world-cup-winners",
      "world-cup-final",
      "world-cup-semi",
      "euros-winners",
    ],
  ],
];
const MIN_POOL = 30;
const top = (pool, value, n) => [...pool].sort((a, b) => value(b) - value(a) || a.name.localeCompare(b.name)).slice(0, n);
for (const [list, size, out] of [
  [DAILY_ONLY, TEAM, questions.daily],
  [FRIENDS_ONLY, 1, questions.friends],
]) {
  for (const [most, ids] of list) {
    const all = players.filter((p) => p[most] != null);
    const whole = (p) => p[most];
    const unfiltered = top(all, whole, size).reduce((n, p) => n + whole(p), 0);
    for (const id of ids) {
      const f = FILTERS.find((x) => x.id === id);
      if (!f) throw new Error(`No filter ${id}`);
      // A round that counts only some seasons: what a player did in them, and anyone who played in them fits.
      const windowed = isWindow(f);
      if (windowed && most !== "goals" && most !== "games") throw new Error(`${id} counts goals or games only`);
      const key = most === "games" ? "apps" : "goals";
      const value = windowed ? (p) => windowRows(p, f).reduce((n, r) => n + r[key], 0) : whole;
      const pool = all.filter((p) => (windowed ? windowRows(p, f).length > 0 : knowsTrait(p.traits, f) && fits(p.traits, f)));
      const best = top(pool, value, size);
      const bestScore = best.reduce((n, p) => n + value(p), 0);
      if (pool.length < MIN_POOL || (!windowed && bestScore === unfiltered)) {
        console.log(`Skipped ${most}-only-${id}: ${pool.length} players, best ${bestScore}`);
        continue;
      }
      out.push({ id: `${most}-only-${id}`, most, filter: id, best: best.map((p) => p.id), bestScore });
    }
  }
}
for (const q of [...questions.daily, ...questions.friends].filter((q) => q.filter))
  console.log(
    `${q.id.padEnd(32)} best ${String(q.bestScore).padStart(5)}: ${q.best.map((id) => players.find((p) => p.id === id).name).join(", ")}`,
  );
for (const q of [...questions.daily, ...questions.friends].slice(0, 99))
  console.log(
    `${q.id.padEnd(18)} best ${String(q.bestScore).padStart(5)}: ${q.best.map((id) => players.find((p) => p.id === id).name).join(", ")}`,
  );

// Each player's seasons, compact: four numbers a row, [season − 1992, club (its place in clubs.json), games, goals].
const clubs = [...new Set(players.flatMap((p) => p.rows.map((r) => r.club)))].sort();
const clubIndex = new Map(clubs.map((c, i) => [c, i]));
for (const p of players) p.traits.y = p.rows.flatMap((r) => [r.season - 1992, clubIndex.get(r.club), r.apps, r.goals]);

fs.mkdirSync(OUT, { recursive: true });
// Compact: [id, name, ...STATS, traits]; the name is left out (null) when it's the same as the id, and a stat is null when
// the article doesn't give it.
// One player per line (Prettier leaves it alone: see .prettierignore).
fs.writeFileSync(
  path.join(OUT, "players.json"),
  `[\n${players.map((p) => JSON.stringify([p.id, p.name === p.id ? null : p.name, ...STATS.map((s) => p[s]), p.traits])).join(",\n")}\n]\n`,
);
fs.writeFileSync(path.join(OUT, "questions.json"), JSON.stringify(questions, null, 1));
fs.writeFileSync(
  path.join(OUT, "clubs.json"),
  JSON.stringify({ clubs, champions: Object.fromEntries(Object.entries(champions).map(([y, c]) => [y, clubIndex.get(c)])) }, null, 1),
);
console.log("Wrote players.json and questions.json");
