// Builds Offside's data from transfermarkt-datasets (transfermarkt.mjs):
//   node scripts/offside/build.mjs            (uses the cached files)
//   node scripts/offside/build.mjs --refresh  (downloads them again first: about 60 MB, free)
// Writes src/games/offside/data/players.json, questions.json and clubs.json. Then run the tests.
//
// Everything counts from 2012–13 (the first season the dataset has every game of) to 2025–26 (its last), in the top
// flights of England, Spain, Italy, Germany and France (the big five), plus the Champions League. Who's in: everyone
// with at least MIN_GAMES big-five league games in those seasons.
//
// Players are saved by their Transfermarkt id, which a rebuild doesn't change.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { FIRST_SEASON, LAST_SEASON, downloadTransfermarkt, rows } from "./transfermarkt.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const CACHE = path.join(HERE, ".cache", "transfermarkt");
const OUT = path.join(HERE, "../../src/games/offside/data");
const NATIONS = JSON.parse(fs.readFileSync(path.join(HERE, "../../src/games/offside/nations.json"), "utf8"));
const FILTERS = JSON.parse(fs.readFileSync(path.join(HERE, "../../src/games/offside/filters.json"), "utf8"));
/** Players with fewer big-five league games than this are left out, so the search isn't full of one-game loanees. */
const MIN_GAMES = 20;
const TEAM = 5;
/** League games for the champions that count as winning the title (as for a Premier League medal). */
const TITLE_GAMES = 5;
/** The big five leagues, by Transfermarkt's code. */
const LEAGUES = ["GB1", "ES1", "IT1", "L1", "FR1"];
const CHAMPIONS_LEAGUE = "CL";

/**
 * Clubs as the game names them, by Transfermarkt id: every big-five club since 2012–13. Transfermarkt's own names are often
 * long ("Società Sportiva Lazio S.p.A.").
 */
const CLUB_NAMES = {
  // England
  11: "Arsenal",
  405: "Aston Villa",
  989: "Bournemouth",
  1148: "Brentford",
  1237: "Brighton & Hove Albion",
  1132: "Burnley",
  603: "Cardiff City",
  631: "Chelsea",
  873: "Crystal Palace",
  29: "Everton",
  931: "Fulham",
  1110: "Huddersfield Town",
  3008: "Hull City",
  677: "Ipswich Town",
  399: "Leeds United",
  1003: "Leicester City",
  31: "Liverpool",
  1031: "Luton Town",
  281: "Manchester City",
  985: "Manchester United",
  641: "Middlesbrough",
  762: "Newcastle United",
  1123: "Norwich City",
  703: "Nottingham Forest",
  1039: "Queens Park Rangers",
  1032: "Reading",
  350: "Sheffield United",
  180: "Southampton",
  512: "Stoke City",
  289: "Sunderland",
  2288: "Swansea City",
  148: "Tottenham Hotspur",
  1010: "Watford",
  984: "West Bromwich Albion",
  379: "West Ham United",
  1071: "Wigan Athletic",
  543: "Wolverhampton Wanderers",
  // Spain
  1108: "Alavés",
  3302: "Almería",
  621: "Athletic Bilbao",
  13: "Atlético Madrid",
  131: "Barcelona",
  2687: "Cádiz",
  940: "Celta Vigo",
  993: "Córdoba",
  897: "Deportivo La Coruña",
  1533: "Eibar",
  1531: "Elche",
  714: "Espanyol",
  3709: "Getafe",
  12321: "Girona",
  16795: "Granada",
  5358: "Huesca",
  472: "Las Palmas",
  1244: "Leganés",
  3368: "Levante",
  1084: "Málaga",
  237: "Mallorca",
  331: "Osasuna",
  367: "Rayo Vallecano",
  150: "Real Betis",
  418: "Real Madrid",
  2497: "Real Oviedo",
  681: "Real Sociedad",
  366: "Real Valladolid",
  142: "Real Zaragoza",
  368: "Sevilla",
  2448: "Sporting Gijón",
  1049: "Valencia",
  1050: "Villarreal",
  // Italy
  800: "Atalanta",
  4171: "Benevento",
  1025: "Bologna",
  19: "Brescia",
  1390: "Cagliari",
  4102: "Carpi",
  1627: "Catania",
  1429: "Cesena",
  862: "Chievo",
  1047: "Como",
  2239: "Cremonese",
  4083: "Crotone",
  749: "Empoli",
  430: "Fiorentina",
  8970: "Frosinone",
  252: "Genoa",
  276: "Hellas Verona",
  46: "Inter",
  506: "Juventus",
  398: "Lazio",
  1005: "Lecce",
  1210: "Livorno",
  5: "AC Milan",
  2919: "Monza",
  6195: "Napoli",
  458: "Palermo",
  130: "Parma",
  2921: "Pescara",
  4172: "Pisa",
  12: "Roma",
  380: "Salernitana",
  1038: "Sampdoria",
  6574: "Sassuolo",
  1387: "Siena",
  2722: "SPAL",
  3522: "Spezia",
  416: "Torino",
  410: "Udinese",
  607: "Venezia",
  // Germany
  10: "Arminia Bielefeld",
  167: "Augsburg",
  15: "Bayer Leverkusen",
  27: "Bayern Munich",
  80: "Bochum",
  16: "Borussia Dortmund",
  18: "Borussia Mönchengladbach",
  105: "Darmstadt",
  23: "Eintracht Braunschweig",
  24: "Eintracht Frankfurt",
  38: "Fortuna Düsseldorf",
  60: "Freiburg",
  65: "Greuther Fürth",
  41: "Hamburg",
  42: "Hannover",
  2036: "Heidenheim",
  44: "Hertha Berlin",
  533: "Hoffenheim",
  269: "Holstein Kiel",
  4795: "Ingolstadt",
  3: "Köln",
  39: "Mainz",
  4: "Nürnberg",
  127: "Paderborn",
  23826: "RB Leipzig",
  33: "Schalke",
  35: "St. Pauli",
  79: "Stuttgart",
  89: "Union Berlin",
  86: "Werder Bremen",
  82: "Wolfsburg",
  // France
  1147: "AC Ajaccio",
  1416: "Amiens",
  1420: "Angers",
  290: "Auxerre",
  595: "Bastia",
  40: "Bordeaux",
  3911: "Brest",
  1162: "Caen",
  3524: "Clermont",
  2969: "Dijon",
  14171: "Évian",
  3558: "GFC Ajaccio",
  855: "Guingamp",
  738: "Le Havre",
  826: "Lens",
  1082: "Lille",
  1158: "Lorient",
  1041: "Lyon",
  244: "Marseille",
  347: "Metz",
  162: "Monaco",
  969: "Montpellier",
  1159: "Nancy",
  995: "Nantes",
  417: "Nice",
  1160: "Nîmes",
  10004: "Paris FC",
  583: "Paris Saint-Germain",
  1421: "Reims",
  273: "Rennes",
  618: "Saint-Étienne",
  750: "Sochaux",
  667: "Strasbourg",
  415: "Toulouse",
  1095: "Troyes",
  1423: "Valenciennes",
};

await downloadTransfermarkt(CACHE, process.argv.includes("--refresh"));
const file = (f) => path.join(CACHE, `${f}.csv.gz`);
const inSeasons = (s) => s >= FIRST_SEASON && s <= LAST_SEASON;

// The games: big-five league games and Champions League games (qualifiers aside), 2012–13 to 2025–26.
const games = new Map();
for (const g of rows(file("games"))) {
  const season = Number(g.season);
  if (!inSeasons(season) || (!LEAGUES.includes(g.competition_id) && g.competition_id !== CHAMPIONS_LEAGUE)) continue;
  games.set(g.game_id, {
    league: g.competition_id,
    season,
    round: g.round,
    home: g.home_club_id,
    away: g.away_club_id,
    homeGoals: Number(g.home_club_goals),
    awayGoals: Number(g.away_club_goals),
    homeManager: g.home_club_manager_name,
    awayManager: g.away_club_manager_name,
  });
}
/** The managers "Played under" filters ask about, by Transfermarkt's name for them. */
const MANAGERS = new Set(FILTERS.filter((f) => f.trait === "manager").map((f) => f.is));
const clubName = (id) => {
  const name = CLUB_NAMES[id];
  if (!name) throw new Error(`No name for club ${id}: add it to CLUB_NAMES`);
  return name;
};

// Each league season's champions: the most points, then goal difference, then goals (data.test.ts checks them).
const tables = new Map();
for (const g of games.values()) {
  if (g.league === CHAMPIONS_LEAGUE) continue;
  const key = `${g.league} ${g.season}`;
  if (!tables.has(key)) tables.set(key, new Map());
  const t = tables.get(key);
  for (const [club, f, a] of [
    [g.home, g.homeGoals, g.awayGoals],
    [g.away, g.awayGoals, g.homeGoals],
  ]) {
    const row = t.get(club) ?? { points: 0, diff: 0, goals: 0 };
    row.points += f > a ? 3 : f === a ? 1 : 0;
    row.diff += f - a;
    row.goals += f;
    t.set(club, row);
  }
}
const champions = {}; // league → season → club id
for (const [key, t] of tables) {
  const [league, season] = key.split(" ");
  const [club] = [...t].sort(([, a], [, b]) => b.points - a.points || b.diff - a.diff || b.goals - a.goals)[0];
  (champions[league] ??= {})[season] = club;
}
// The Champions League's winners, by its final (a shoot-out is in the score). The 2025–26 final isn't in the dataset:
// PSG beat Arsenal on penalties (1–1), 30 May 2026 (uefa.com).
const clWinners = {};
for (const g of games.values())
  if (g.league === CHAMPIONS_LEAGUE && g.round === "Final") clWinners[g.season] = g.homeGoals > g.awayGoals ? g.home : g.away;
clWinners[LAST_SEASON] ??= "583";

// Everyone's numbers, from every appearance.
const tmPlayers = new Map();
for (const r of rows(file("players"))) tmPlayers.set(r.player_id, r);
const stats = new Map();
const statsOf = (id) => {
  if (!stats.has(id))
    stats.set(id, {
      id,
      rows: new Map(), // "season club" → { season, club, apps, goals, assists }
      clApps: 0,
      clGoals: 0,
      clClubs: new Set(), // "season club" they played in the Champions League for
      cleanSheets: 0,
      wins: 0,
      hatTricks: 0,
      yellows: 0,
      penalties: 0,
      headers: 0,
      managers: new Map(), // listed manager → club ids they played under them for
      numbers: new Set(), // shirt numbers worn in league games (the line-ups start in 2013–14)
    });
  return stats.get(id);
};
/** One player's game: their club, goals, assists, cards and minutes (Transfermarkt's appearances, or filled in below). */
function addAppearance(a) {
  const g = games.get(a.game_id);
  if (!g) return;
  const p = statsOf(a.player_id);
  const goals = Number(a.goals) || 0;
  if (g.league === CHAMPIONS_LEAGUE) {
    p.clApps++;
    p.clGoals += goals;
    p.clClubs.add(`${g.season} ${a.player_club_id}`);
    return;
  }
  const home = a.player_club_id === g.home;
  const [f, against] = home ? [g.homeGoals, g.awayGoals] : [g.awayGoals, g.homeGoals];
  const key = `${g.season} ${a.player_club_id}`;
  const row = p.rows.get(key) ?? { season: g.season, club: a.player_club_id, apps: 0, goals: 0, assists: 0 };
  row.apps++;
  row.goals += goals;
  row.assists += Number(a.assists) || 0;
  p.rows.set(key, row);
  if (f > against) p.wins++;
  if (goals >= 3) p.hatTricks++;
  if (tmPlayers.get(a.player_id)?.position === "Goalkeeper" && against === 0 && Number(a.minutes_played) >= 90) p.cleanSheets++;
  p.yellows += Number(a.yellow_cards) || 0;
  const manager = home ? g.homeManager : g.awayManager;
  if (MANAGERS.has(manager)) {
    if (!p.managers.has(manager)) p.managers.set(manager, new Set());
    p.managers.get(manager).add(a.player_club_id);
  }
}
const appeared = new Set(); // "game player"
for (const a of rows(file("appearances"))) {
  if (!games.has(a.game_id)) continue;
  appeared.add(`${a.game_id} ${a.player_id}`);
  addAppearance(a);
}
// The appearances miss some players' games, a few whole team seasons (Atlético Madrid's 2014–15, Real Madrid's
// 2020–21): those are filled in from the line-ups (starters, and subs who came on) and the match events (goals, own goals
// aside, assists, cards, and substitutions for the minutes). Goals read this way match the appearances exactly; assists
// and cards nearly always.
const events = new Map(); // "game player" → what they did
const eventsOf = (key) => {
  if (!events.has(key)) events.set(key, { goals: 0, assists: 0, yellows: 0, reds: 0, off: false, on: false });
  return events.get(key);
};
for (const e of rows(file("game_events"))) {
  if (!games.has(e.game_id)) continue;
  const key = `${e.game_id} ${e.player_id}`;
  if (e.type === "Goals") {
    if (!e.description.startsWith(", Own-goal")) eventsOf(key).goals++;
    // How it went in: the description starts with it (", Penalty, 3. Goal of the Season"). League goals only.
    const how = e.description.replace(/^, /, "").split(",")[0].trim();
    if (games.get(e.game_id).league !== CHAMPIONS_LEAGUE) {
      if (how === "Penalty") statsOf(e.player_id).penalties++;
      if (how === "Header") statsOf(e.player_id).headers++;
    }
    if (e.player_assist_id) eventsOf(`${e.game_id} ${e.player_assist_id}`).assists++;
  } else if (e.type === "Cards") {
    if (/Second yellow|Red card/.test(e.description)) eventsOf(key).reds++;
    else eventsOf(key).yellows++;
  } else if (e.type === "Substitutions") {
    eventsOf(key).off = true;
    if (e.player_in_id) eventsOf(`${e.game_id} ${e.player_in_id}`).on = true;
  }
}
let filled = 0;
for (const l of rows(file("game_lineups"))) {
  const key = `${l.game_id} ${l.player_id}`;
  if (!games.has(l.game_id)) continue;
  if (!appeared.has(key)) {
    const e = events.get(key) ?? { goals: 0, assists: 0, yellows: 0, reds: 0, off: false, on: false };
    if (l.type !== "starting_lineup" && !e.on) continue;
    appeared.add(key);
    filled++;
    if (!tmPlayers.has(l.player_id)) tmPlayers.set(l.player_id, { player_id: l.player_id, name: l.player_name });
    addAppearance({
      game_id: l.game_id,
      player_id: l.player_id,
      player_club_id: l.club_id,
      goals: e.goals,
      assists: e.assists,
      yellow_cards: e.yellows,
      minutes_played: l.type === "starting_lineup" && !e.off && !e.reds ? 90 : 0,
    });
  }
  // The shirt number they played in (a sub who never came on doesn't count).
  if (games.get(l.game_id).league !== CHAMPIONS_LEAGUE && /^\d+$/.test(l.number)) statsOf(l.player_id).numbers.add(Number(l.number));
}
console.log(`Filled in ${filled} games missing from the appearances, from line-ups and match events`);
// Transfer fees paid for them from the summer of 2012 on, in millions of euros. No round asks about them any more: the
// dataset has no transfers for anyone whose last season was 2022 or earlier (Bale, Higuaín, Özil all show 0). Kept for
// the Daily that used them.
const fees = new Map();
for (const t of rows(file("transfers"))) {
  const d = t.transfer_date;
  if (d < `${FIRST_SEASON}-07-01` || d > `${LAST_SEASON + 1}-06-30`) continue;
  fees.set(t.player_id, (fees.get(t.player_id) ?? 0) + (Number(t.transfer_fee) || 0));
}

/** The league each big-five club plays in (each stays in its country's league). */
const leagueByClub = {};
for (const g of games.values()) if (g.league !== CHAMPIONS_LEAGUE) leagueByClub[g.home] = g.league;
const leagueOf = (club) => leagueByClub[club] ?? null;

const nationOf = new Map(NATIONS.flatMap((n) => n.transfermarkt.map((t) => [t, n.code])));
/** Main position: G, D, M or F, and MF for a winger (who counts as a midfielder and a forward). */
function position(r) {
  if (/Winger/.test(r.sub_position)) return "MF";
  return { Goalkeeper: "G", Defender: "D", Midfield: "M", Attack: "F" }[r.position];
}

const players = [];
const missingNations = new Set();
for (const s of stats.values()) {
  const rs = [...s.rows.values()].sort((a, b) => a.season - b.season || clubName(a.club).localeCompare(clubName(b.club)));
  const games = rs.reduce((n, r) => n + r.apps, 0);
  if (games < MIN_GAMES) continue;
  const tm = tmPlayers.get(s.id);
  if (!tm) throw new Error(`No player ${s.id}`);
  const goalsBySeason = new Map();
  for (const r of rs) goalsBySeason.set(r.season, (goalsBySeason.get(r.season) ?? 0) + r.goals);
  const born = tm.date_of_birth?.slice(0, 10);
  const nation = nationOf.get(tm.country_of_citizenship);
  if (tm.country_of_citizenship && !nation) missingNations.add(tm.country_of_citizenship);
  const traits = Object.fromEntries(
    Object.entries({
      n: nation,
      p: position(tm),
      b: born ? Number(born.slice(0, 4)) : null,
      bd: born ? Number(born.slice(5, 7)) * 100 + Number(born.slice(8, 10)) : null,
      h: Number(tm.height_in_cm) || null,
    }).filter(([, v]) => v != null),
  );
  players.push({
    id: s.id,
    name: tm.name,
    rows: rs.map((r) => ({ ...r, club: clubName(r.club) })),
    traits,
    goals: rs.reduce((n, r) => n + r.goals, 0),
    games,
    assists: rs.reduce((n, r) => n + r.assists, 0),
    titles: rs.filter((r) => r.apps >= TITLE_GAMES && champions[leagueOf(r.club)]?.[r.season] === r.club).length,
    clubs: new Set(rs.map((r) => r.club)).size,
    seasons: goalsBySeason.size,
    clApps: s.clApps,
    clGoals: s.clGoals,
    clTitles: [...s.clClubs].filter((k) => {
      const [season, club] = k.split(" ");
      return clWinners[season] === club;
    }).length,
    cleanSheets: s.cleanSheets,
    wins: s.wins,
    hatTricks: s.hatTricks,
    tenGoalSeasons: [...goalsBySeason.values()].filter((g) => g >= 10).length,
    bestSeason: Math.max(0, ...goalsBySeason.values()),
    yellows: s.yellows,
    penalties: s.penalties,
    headers: s.headers,
    managers: [...s.managers].map(([m, clubs]) => [m, [...clubs].map(clubName)]),
    numbers: [...s.numbers].sort((a, b) => a - b),
    fees: Math.round((fees.get(s.id) ?? 0) / 1e6),
    peakValue: Math.round((Number(tm.highest_market_value_in_eur) || 0) / 1e6),
  });
}
if (missingNations.size) throw new Error(`Nations to add to nations.json: ${[...missingNations].join(", ")}`);
for (const p of players) if (p.numbers.length) p.traits.k = p.numbers;

// Teammates of the stars "Played with" filters ask about: a season at the same club, both playing in its league games.
const byId = new Map(players.map((p) => [p.id, p]));
for (const p of players) p.teammates = new Map(); // star's id → clubs they shared
for (const id of FILTERS.filter((f) => f.trait === "teammate").map((f) => f.player)) {
  const star = byId.get(id);
  if (!star) throw new Error(`No player ${id} to play with`);
  const theirs = new Set(star.rows.map((r) => `${r.season} ${r.club}`));
  for (const p of players) {
    if (p === star) continue;
    for (const r of p.rows.filter((r) => theirs.has(`${r.season} ${r.club}`))) {
      if (!p.teammates.has(id)) p.teammates.set(id, new Set());
      p.teammates.get(id).add(r.club);
    }
  }
}

// Two players with the same name get their birth year after it ("Danilo (born 1991)"), and the club where they played
// the most if that's the same too.
const byName = Map.groupBy(players, (p) => p.name);
for (const same of byName.values()) {
  if (same.length < 2) continue;
  for (const p of same) {
    const year = same.filter((q) => q.traits.b === p.traits.b).length > 1 ? null : p.traits.b;
    const club = /** @type {[string, any[]][]} */ (Object.entries(Object.groupBy(p.rows, (r) => r.club)))
      .map(([c, rs]) => [c, rs.reduce((n, r) => n + r.apps, 0)])
      .sort((a, b) => b[1] - a[1])[0][0];
    p.name = `${p.name} (${year != null ? `born ${year}` : club})`;
  }
}
players.sort((a, b) => a.name.localeCompare(b.name));
if (new Set(players.map((p) => p.name)).size !== players.length) throw new Error("Two players with the same name");

// The clubs, each with its league (null outside the big five), and each league season's champions as places in the list.
const clubNames = [...new Set(Object.values(CLUB_NAMES))].sort((a, b) => a.localeCompare(b));
/** @type {Map<string, any>} */
const clubIndex = new Map(clubNames.map((c, i) => [c, i]));
const clubLeague = clubNames.map((c) => {
  const id = Object.keys(CLUB_NAMES).find((k) => CLUB_NAMES[k] === c);
  return leagueOf(id);
});
const championsByName = Object.fromEntries(
  Object.entries(champions).map(([league, bySeason]) => [
    league,
    Object.fromEntries(Object.entries(bySeason).map(([s, id]) => [s, clubName(id)])),
  ]),
);
for (const [league, bySeason] of Object.entries(championsByName))
  console.log(
    `Champions, ${league}: ${Object.entries(bySeason)
      .map(([s, c]) => `${s} ${c}`)
      .join(", ")}`,
  );
console.log(
  `Champions League: ${Object.entries(clWinners)
    .map(([s, c]) => `${s} ${clubName(c)}`)
    .join(", ")}`,
);

/** Keep in step with `windowRows` in src/games/offside/filters.ts. */
const ageAt = (t, season) => season - t.b - ((t.bd ?? 101) > 801 ? 1 : 0);
function windowRows(p, f) {
  const between = (v) => v >= (f.from ?? -Infinity) && v < (f.to ?? Infinity);
  if (f.trait === "window")
    return p.rows.filter(
      (r) => between(r.season) && (!f.club || r.club === f.club) && (!f.league || clubLeague[clubIndex.get(r.club)] === f.league),
    );
  if (f.trait === "age") return p.traits.b == null ? [] : p.rows.filter((r) => between(ageAt(p.traits, r.season)));
  if (f.trait === "titleSeasons") return p.rows.filter((r) => championsByName[clubLeague[clubIndex.get(r.club)]]?.[r.season] === r.club);
  return null;
}
const isWindow = (f) => ["window", "age", "titleSeasons"].includes(f.trait);
/** Keep in step with `fits` in src/games/offside/filters.ts (data.test.ts checks every best answer with it). */
function fits(p, f) {
  const t = p.traits;
  const between = (v) => v != null && v >= (f.from ?? -Infinity) && v < (f.to ?? Infinity);
  const leagues = new Set(p.rows.map((r) => clubLeague[clubIndex.get(r.club)]));
  switch (f.trait) {
    case "nation":
      return t.n === f.is;
    case "position":
      return !!t.p?.includes(f.is);
    case "born":
      return between(t.b);
    case "height":
      return between(t.h == null ? null : Math.round(t.h / 2.54));
    case "league":
      return leagues.has(f.is);
    case "notLeague":
      return !leagues.has(f.is);
    case "club":
      return f.clubs.some((c) => p.rows.some((r) => r.club === c));
    case "teammate":
      return p.teammates.has(f.player);
    case "manager":
      return p.managers.some(([m]) => m === f.is);
    case "number":
      return !!t.k?.includes(Number(f.is));
  }
  throw new Error(`Unknown filter ${f.id}`);
}
const knowsTrait = (t, f) =>
  ({ nation: t.n != null, position: t.p != null, born: t.b != null, height: t.h != null, age: t.b != null, number: t.k != null })[
    f.trait
  ] ?? true;
for (const f of FILTERS)
  for (const c of [...(f.clubs ?? []), ...(f.club ? [f.club] : [])]) if (!clubIndex.has(c)) throw new Error(`No club ${c} (${f.id})`);

// Rounds with a limit: [what to get the most of, what's limited, the limits]. A bigger limit that doesn't change the
// best answer is the same question twice, so it's skipped.
// Clubs' are retired (DAILY_QUESTIONS in data.ts), but past days still need them.
/** @type {[most: string, limited: string, limits: number[]][]} */
const DAILY = [
  ["goals", "titles", [0, 1, 2, 3, 5]],
  ["games", "titles", [0, 1, 2, 3]],
  ["goals", "games", [500, 800, 1100]],
  ["games", "clubs", [5, 6, 7, 8]],
  ["goals", "clApps", [0, 25, 50, 100, 200]],
  ["goals", "peakValue", [50, 100, 200]],
  ["assists", "titles", [0, 1, 2]],
  ["assists", "goals", [25, 50, 100]],
  ["titles", "games", [600, 900, 1200]],
  ["titles", "clubs", [5, 7]],
  ["clApps", "titles", [0, 2, 4]],
  ["clGoals", "titles", [0, 1, 3]],
  ["clGoals", "goals", [100, 200, 400]],
  ["clTitles", "titles", [0, 2, 5]],
  ["cleanSheets", "titles", [0, 1, 2]],
  ["cleanSheets", "clApps", [0, 25, 50]],
  ["wins", "titles", [0, 1, 2]],
  ["wins", "games", [800, 1100]],
  ["hatTricks", "titles", [0, 1, 2]],
  ["hatTricks", "goals", [200, 300, 400]],
  ["bestSeason", "titles", [0, 1]],
  ["tenGoalSeasons", "titles", [0, 1]],
  ["tenGoalSeasons", "clubs", [5, 7]],
  ["yellows", "games", [500, 800, 1100]],
  ["yellows", "titles", [0, 1]],
  ["penalties", "titles", [0, 1, 2]],
  ["headers", "titles", [0, 1, 2]],
  ["peakValue", "titles", [0, 1, 2]],
  ["peakValue", "games", [300, 500]],
  ["seasons", "titles", [0, 1]],
  ["seasons", "clubs", [5, 6]],
];
/** @type {[most: string, limited: string, limits: number[]][]} */
const FRIENDS = [
  ["goals", "titles", [0, 1, 2]],
  ["games", "titles", [0, 1]],
  ["goals", "games", [50, 100, 150, 250]],
  ["games", "clubs", [1, 2]],
  // One player at a time also suits a few that would be dull for a team: one-club scorers, defenders who never scored,
  // and squad players with a cupboard of medals.
  ["goals", "clubs", [1, 2]],
  ["games", "goals", [0, 5]],
  ["titles", "games", [50, 100, 150, 250]],
  ["goals", "clApps", [0, 10, 25]],
  ["goals", "peakValue", [10, 25, 50]],
  ["assists", "titles", [0, 1]],
  ["assists", "goals", [5, 10, 25]],
  ["clApps", "titles", [0, 1]],
  ["clGoals", "titles", [0, 1]],
  ["clTitles", "titles", [0, 1]],
  ["clTitles", "clApps", [25, 50]],
  ["cleanSheets", "titles", [0, 1]],
  ["wins", "titles", [0]],
  ["hatTricks", "titles", [0]],
  ["hatTricks", "goals", [50, 100]],
  ["bestSeason", "titles", [0]],
  ["tenGoalSeasons", "titles", [0]],
  ["yellows", "games", [100, 200]],
  ["yellows", "titles", [0]],
  ["penalties", "titles", [0, 1]],
  ["headers", "titles", [0, 1]],
  ["peakValue", "titles", [0]],
  ["peakValue", "games", [30, 75]],
  ["seasons", "titles", [0]],
  ["seasons", "clubs", [1]],
];

/** The best team of `size` under the limit: most `most`, with the total `limited` at most `limit`. Exact (by DP). */
function bestTeam(most, limited, limit, size) {
  // Players worth nothing only fill a team, so a few of the cheapest are enough.
  const zero = players.filter((p) => p[most] === 0 && p[limited] <= limit).sort((a, b) => a[limited] - b[limited]);
  const pool = [...players.filter((p) => p[most] > 0 && p[limited] <= limit), ...zero.slice(0, size)];
  // best[k][b] = { score, picks } for k players using exactly b of the limit (0/1: each player once).
  const best = Array.from({ length: size + 1 }, () => Array.from({ length: limit + 1 }, () => /** @type {any} */ (null)));
  best[0][0] = { score: 0, picks: [] };
  for (const p of pool) {
    const w = p[limited];
    for (let k = size - 1; k >= 0; k--)
      for (let b = limit - w; b >= 0; b--) {
        const cur = best[k][b];
        if (!cur) continue;
        const score = cur.score + p[most];
        const at = best[k + 1][b + w];
        if (!at || at.score < score) best[k + 1][b + w] = { score, picks: [...cur.picks, p.id] };
      }
  }
  return best[size].filter(Boolean).reduce((a, b) => (b.score > a.score ? b : a));
}

/** @type {{ daily: any[], friends: any[] }} */
const questions = { daily: [], friends: [] };
for (const [most, limited, limits] of DAILY) {
  let last = null;
  for (const limit of limits) {
    const { score, picks } = bestTeam(most, limited, limit, TEAM);
    if (score === last || score === 0) continue;
    last = score;
    questions.daily.push({ id: `${most}-${limited}-${limit}`, most, limited, limit, best: picks, bestScore: score });
  }
}
for (const [most, limited, limits] of FRIENDS) {
  let last = null;
  for (const limit of limits) {
    const p = players.filter((q) => q[limited] <= limit).reduce((a, b) => (b[most] > a[most] ? b : a));
    if (p[most] === last || p[most] === 0) continue;
    last = p[most];
    questions.friends.push({ id: `${most}-${limited}-${limit}`, most, limited, limit, best: [p.id], bestScore: p[most] });
  }
}

// Rounds with a filter instead of a limit ("most goals, Spanish players only"): the best answer is simply the top of the
// filtered list. Anyone can be picked (a pick that doesn't fit scores nothing), but only players we know enough about. A
// filter that doesn't change the best answer, leaves too few players to choose from, or too few who have any of the
// stat, is skipped.
// Retired filters (see filters.ts) get no rounds.
const ofKind = (...traits) => FILTERS.filter((f) => !f.retired && traits.includes(f.trait)).map((f) => f.id);
const windows = (test) => FILTERS.filter((f) => f.trait === "window" && test(f)).map((f) => f.id);
const SINGLE_SEASONS = windows((f) => f.from != null && f.to - f.from === 1);
const SPANS = [...windows((f) => f.from != null && f.to - f.from > 1), ...ofKind("age", "titleSeasons")];
const CLUB_ONLY = windows((f) => f.club || f.league);
const CLUBS = ofKind("club");
const LEAGUE = ofKind("league", "notLeague");
const PEOPLE = ofKind("teammate", "manager", "number");
const ROUNDS = [
  // Seasons that count: a club's or a league's, single seasons (goals and assists only: too many players play every
  // game), spans, by age and title-winning seasons.
  ...["goals", "games", "assists"].map((m) => [m, [...CLUB_ONLY, ...SPANS]]),
  ...["goals", "assists"].map((m) => [m, SINGLE_SEASONS]),
  // Who they are, over their whole time in the big five.
  ...["goals", "games", "assists", "titles", "clGoals", "clApps", "wins", "peakValue", "bestSeason", "yellows", "penalties", "headers"].map(
    (m) => [m, ofKind("nation")],
  ),
  ["cleanSheets", ofKind("nation").slice(0, 12)],
  ...["goals", "games", "assists", "titles", "clApps", "wins", "peakValue", "yellows", "headers"].map((m) => [m, ofKind("position")]),
  ...["goals", "games", "assists", "titles", "clGoals", "peakValue", "hatTricks"].map((m) => [m, ofKind("born")]),
  ...["goals", "games", "assists", "titles", "peakValue", "bestSeason", "headers"].map((m) => [m, ofKind("height")]),
  ...[
    "goals",
    "games",
    "assists",
    "titles",
    "clGoals",
    "clApps",
    "clTitles",
    "peakValue",
    "cleanSheets",
    "wins",
    "hatTricks",
    "yellows",
    "bestSeason",
    "penalties",
    "headers",
  ].map((m) => [m, [...CLUBS, ...LEAGUE]]),
  // Who they played with, under, and in: "Club teammate of Kane", "Played under Guardiola", "Wore the number 10".
  ...[
    "goals",
    "games",
    "assists",
    "titles",
    "clGoals",
    "clApps",
    "clTitles",
    "peakValue",
    "wins",
    "hatTricks",
    "yellows",
    "bestSeason",
    "penalties",
    "headers",
  ].map((m) => [m, PEOPLE]),
];
const MIN_POOL = 30;
/**
 * A "most goals in one season" round needs a big season or two to aim for: one whose best team of 5 scores fewer than
 * this is skipped (Morocco's best five seasons add up to 64), in the Daily and with friends alike.
 */
const MIN_BEST_SEASONS = 70;
/**
 * A team round where one player is most of the best team's total (Lewandowski is 66% of Poland's goals) is skipped: after
 * the obvious pick, the rest hardly score.
 */
const MAX_SHARE = 0.45;
/** A round whose best pick is worth this little is skipped: dozens tie at the top (any five of Barcelona's 2015 winners). */
const MIN_TOP = 3;
/**
 * A nation needs players people know: this many who were worth €40m+ at their peak (STAR_VALUE). The Daily needs five who
 * fit, so only the big football nations (Croatia, Uruguay and up); with friends one pick is enough (Morocco, Senegal…).
 */
const NATION_STARS = { daily: 10, friends: 6 };
const STAR_VALUE = 40;
const starsOf = new Map();
for (const p of players) if (p.peakValue >= STAR_VALUE) starsOf.set(p.traits.n, (starsOf.get(p.traits.n) ?? 0) + 1);
/** Keepers' goals and assists are too few to play for. */
const NOT_FOR_KEEPERS = new Set(["goals", "assists"]);
const top = (pool, value, n) =>
  [...pool]
    .filter((p) => value(p) > 0)
    .sort((a, b) => value(b) - value(a) || a.name.localeCompare(b.name))
    .slice(0, n);
for (const [size, out] of /** @type {[number, any[]][]} */ ([
  [TEAM, questions.daily],
  [1, questions.friends],
])) {
  for (const [most, ids] of ROUNDS) {
    const whole = (p) => p[most];
    const unfiltered = top(players, whole, size).reduce((n, p) => n + whole(p), 0);
    for (const id of ids) {
      const f = FILTERS.find((x) => x.id === id);
      if (!f) throw new Error(`No filter ${id}`);
      const windowed = isWindow(f);
      const key = { goals: "goals", games: "apps", assists: "assists" }[most];
      if (windowed && !key) throw new Error(`${id} counts goals, games or assists only`);
      const value = windowed ? (p) => windowRows(p, f).reduce((n, r) => n + r[key], 0) : whole;
      const pool = players.filter((p) => knowsTrait(p.traits, f) && (windowed ? windowRows(p, f).length > 0 : fits(p, f)));
      const best = top(pool, value, size);
      const bestScore = best.reduce((n, p) => n + value(p), 0);
      if (pool.length < MIN_POOL || best.length < size || (!windowed && bestScore === unfiltered)) continue;
      if (most === "bestSeason" && top(pool, value, TEAM).reduce((n, p) => n + value(p), 0) < MIN_BEST_SEASONS) continue;
      if (value(best[0]) < MIN_TOP || (size > 1 && value(best[0]) > bestScore * MAX_SHARE)) continue;
      if (f.trait === "position" && f.is === "G" && NOT_FOR_KEEPERS.has(most)) continue;
      if (f.trait === "nation" && (starsOf.get(f.is) ?? 0) < NATION_STARS[size > 1 ? "daily" : "friends"]) continue;
      out.push({ id: `${most}-only-${id}`, most, filter: id, best: best.map((p) => p.id), bestScore });
    }
  }
  // "Played for Liverpool or Everton" is no question of its own when its best answer is Liverpool's alone, or a whole
  // league's ("Played for Real Madrid or Barcelona" and La Liga); nor is "Played under Simeone" when it's Atlético's.
  const answer = (q) => `${q.most} ${[...q.best].sort().join()}`;
  const single = new Set(
    out.filter((q) => q.filter && (FILTERS.find((f) => f.id === q.filter).clubs?.length === 1 || LEAGUE.includes(q.filter))).map(answer),
  );
  out.splice(
    0,
    out.length,
    ...out.filter(
      (q) =>
        !((q.filter && FILTERS.find((f) => f.id === q.filter).clubs?.length > 1) || PEOPLE.includes(q.filter)) || !single.has(answer(q)),
    ),
  );
}
const nameOf = new Map(players.map((p) => [p.id, p.name]));
for (const q of questions.daily.filter((_, i) => i % 25 === 0))
  console.log(`${q.id.padEnd(40)} best ${String(q.bestScore).padStart(5)}: ${q.best.map((id) => nameOf.get(id)).join(", ")}`);
console.log(`${players.length} players; ${questions.daily.length} Daily questions, ${questions.friends.length} with friends`);

fs.mkdirSync(OUT, { recursive: true });
// Compact: [id, name, ...STATS, traits]. Traits add y, every season's rows, five numbers each: [season − FIRST_SEASON,
// club (its place in clubs.json), games, goals, assists]; m, the listed managers they played under (their clubs then, as
// places in clubs.json); k, the shirt numbers they wore; and w, the listed stars they played with (the clubs they shared).
// One player per line (Prettier leaves it alone: see .prettierignore).
const STATS = [
  "goals",
  "games",
  "assists",
  "titles",
  "clubs",
  "seasons",
  "clApps",
  "clGoals",
  "clTitles",
  "cleanSheets",
  "wins",
  "hatTricks",
  "tenGoalSeasons",
  "bestSeason",
  "yellows",
  "fees",
  "peakValue",
  "penalties",
  "headers",
]; // Keep in step with STAT_KEYS in src/games/offside/settings.ts.
for (const p of players) {
  p.traits.y = p.rows.flatMap((r) => [r.season - FIRST_SEASON, clubIndex.get(r.club), r.apps, r.goals, r.assists]);
  if (p.managers.length) p.traits.m = Object.fromEntries(p.managers.map(([m, clubs]) => [m, clubs.map((c) => clubIndex.get(c))]));
  if (p.teammates.size)
    p.traits.w = Object.fromEntries([...p.teammates].map(([id, clubs]) => [id, [...clubs].map((c) => clubIndex.get(c))]));
}
fs.writeFileSync(
  path.join(OUT, "players.json"),
  `[\n${players.map((p) => JSON.stringify([p.id, p.name, ...STATS.map((s) => p[s]), p.traits])).join(",\n")}\n]\n`,
);
fs.writeFileSync(path.join(OUT, "questions.json"), JSON.stringify(questions, null, 1));
fs.writeFileSync(
  path.join(OUT, "clubs.json"),
  JSON.stringify(
    {
      clubs: clubNames,
      leagues: clubLeague,
      champions: Object.fromEntries(
        Object.entries(championsByName).map(([l, by]) => [
          l,
          Object.fromEntries(Object.entries(by).map(([s, c]) => [s, clubIndex.get(c)])),
        ]),
      ),
    },
    null,
    1,
  ),
);
console.log("Wrote players.json, questions.json and clubs.json");
