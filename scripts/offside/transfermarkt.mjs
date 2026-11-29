// Offside's stats from transfermarkt-datasets (https://github.com/dcaribou/transfermarkt-datasets, CC0): Premier League
// assists and cards since 2012–13 (the first season it has every game of), the transfer fees paid for a player over their
// career, and their highest market value. Its CSV files are downloaded once into .cache/transfermarkt/ (about 60 MB;
// --refresh downloads them again). It stopped updating in July 2026, so it ends with 2025–26.
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

const BASE = "https://pub-e682421888d945d684bcae8890b0ec20.r2.dev/data";
const FILES = ["players", "appearances", "transfers", "games"];
/** The first season with every Premier League game (2012 for 2012–13), and the last. */
export const FIRST_SEASON = 2012;
export const LAST_SEASON = 2025;
const PREMIER_LEAGUE = "GB1";

/** Download the CSV files into `dir`, unless they're there already. */
export async function downloadTransfermarkt(dir, refresh = false) {
  fs.mkdirSync(dir, { recursive: true });
  for (const f of FILES) {
    const file = path.join(dir, `${f}.csv.gz`);
    if (fs.existsSync(file) && !refresh) continue;
    const res = await fetch(`${BASE}/${f}.csv.gz`);
    if (!res.ok) throw new Error(`${f}.csv.gz: ${res.status}`);
    fs.writeFileSync(file, Buffer.from(await res.arrayBuffer()));
  }
}

/** The rows of a gzipped CSV file, as objects by heading. Fields are quoted, and may hold commas. */
function* rows(file) {
  const text = zlib.gunzipSync(fs.readFileSync(file)).toString("utf8");
  let i = 0;
  const record = () => {
    const out = [];
    for (;;) {
      let v = "";
      if (text[i] === '"') {
        i++;
        for (;;) {
          const j = text.indexOf('"', i);
          v += text.slice(i, j);
          i = j + 1;
          if (text[i] === '"') {
            v += '"';
            i++;
          } else break;
        }
      } else {
        while (i < text.length && text[i] !== "," && text[i] !== "\n" && text[i] !== "\r") v += text[i++];
      }
      out.push(v);
      if (text[i] === ",") {
        i++;
        continue;
      }
      if (text[i] === "\r") i++;
      if (text[i] === "\n") i++;
      return out;
    }
  };
  const head = record();
  while (i < text.length) {
    const r = record();
    yield Object.fromEntries(head.map((h, k) => [h, r[k]]));
  }
}

/** "Heung-min Son" and "Son Heung-min" alike: lowercase letters, no accents, in order. */
const words = (s) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/ø/gi, "o")
    .replace(/æ/gi, "ae")
    .replace(/ß/g, "ss")
    .replace(/\s*\(.*\)$/, "")
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter(Boolean);

/** A full name as a key, its words in any order: "Park Ji-sung" and "Ji-sung Park", "Eric Garcia" and "Eric García". */
const nameKey = (s) => words(s).sort().join(" ");

/** Days between two "1988-06-01" dates; 0 when ours isn't known (only the year is). */
const daysApart = (a, b) => (b ? Math.abs(Date.parse(a) - Date.parse(b)) / 86_400_000 : 0);

/**
 * Each player's numbers from the dataset, by their id: { assists, yellows, reds } in the Premier League since FIRST_SEASON,
 * { fees } (all the transfer fees paid for them, in millions of euros) and { peakValue } (their highest market value, in
 * millions of euros). Players (`players`: id, name, traits b and bd, and their Premier League rows) are matched by birthday
 * and a name in common, a birthday and the same games, or a full name and birth year with a birthday less than a month
 * out or the same games. Returns the
 * numbers, the players it couldn't match who played here since FIRST_SEASON, and the matches made without their birthday
 * and a name in common (to check by eye after a rebuild).
 */
export function transfermarktStats(dir, players) {
  const tm = new Map();
  const byBirthday = new Map();
  const byName = new Map();
  for (const r of rows(path.join(dir, "players.csv.gz"))) {
    const born = r.date_of_birth?.slice(0, 10) || null;
    const p = {
      id: r.player_id,
      name: r.name,
      born,
      peak: Number(r.highest_market_value_in_eur) || 0,
      games: 0,
      assists: 0,
      yellows: 0,
      reds: 0,
      fees: 0,
    };
    tm.set(p.id, p);
    const key = nameKey(r.name);
    if (!byName.has(key)) byName.set(key, []);
    byName.get(key).push(p);
    if (!born) continue;
    if (!byBirthday.has(born)) byBirthday.set(born, []);
    byBirthday.get(born).push(p);
  }
  const plGames = new Set();
  for (const g of rows(path.join(dir, "games.csv.gz")))
    if (g.competition_id === PREMIER_LEAGUE && Number(g.season) >= FIRST_SEASON && Number(g.season) <= LAST_SEASON) plGames.add(g.game_id);
  for (const a of rows(path.join(dir, "appearances.csv.gz"))) {
    if (!plGames.has(a.game_id)) continue;
    const p = tm.get(a.player_id);
    if (!p) continue;
    p.games++;
    p.assists += Number(a.assists) || 0;
    p.yellows += Number(a.yellow_cards) || 0;
    p.reds += Number(a.red_cards) || 0;
  }
  for (const t of rows(path.join(dir, "transfers.csv.gz"))) {
    const p = tm.get(t.player_id);
    if (p) p.fees += Number(t.transfer_fee) || 0;
  }

  const out = new Map();
  const unmatched = [];
  const loose = [];
  const used = new Map();
  for (const p of players) {
    const since = p.rows.filter((r) => r.season >= FIRST_SEASON && r.season <= LAST_SEASON).reduce((n, r) => n + r.apps, 0);
    const mmdd = p.traits.bd;
    const born =
      p.traits.b != null && mmdd != null
        ? `${p.traits.b}-${String(Math.floor(mmdd / 100)).padStart(2, "0")}-${String(mmdd % 100).padStart(2, "0")}`
        : null;
    const mine = new Set(words(p.id).concat(words(p.name)));
    const sameGames = (c) => since >= 10 && Math.abs(c.games - since) <= Math.max(3, since * 0.05);
    const closest = (cs) => cs.sort((a, b) => Math.abs(a.games - since) - Math.abs(b.games - since))[0];
    const sameDay = born ? (byBirthday.get(born) ?? []) : [];
    // Their birthday and a name in common. One is them; of several, the one with (about) their games since FIRST_SEASON.
    const named = sameDay.filter((c) => words(c.name).some((w) => w.length > 2 && mine.has(w)));
    let match = closest(named);
    if (match && named.length > 1 && !sameGames(match)) match = null;
    const exact = match;
    // Known by a nickname there ("Chicharito", "Zanka"): their birthday, and the same games (to one, as two players born
    // on the same day can have played about as much: Jamie Mackie and James Perch).
    match ??= closest(sameDay.filter((c) => since >= 10 && Math.abs(c.games - since) <= 1));
    // The sources disagree on the birthday (by a day, or a few), or Transfermarkt doesn't give one: their full name and
    // birth year, with the birthday less than a month out or the same games.
    match ??= closest(
      [nameKey(p.id), nameKey(p.name)]
        .flatMap((k) => byName.get(k) ?? [])
        .filter((c) =>
          c.born && p.traits.b != null
            ? Number(c.born.slice(0, 4)) === p.traits.b && (daysApart(c.born, born) <= 31 || sameGames(c))
            : sameGames(c),
        ),
    );
    if (match && !exact)
      loose.push(`${p.id} as ${match.name} (born ${match.born ?? "?"}, ${match.games} games; here ${born ?? p.traits.b}, ${since})`);
    if (match && used.has(match.id)) throw new Error(`${p.id} and ${used.get(match.id)} both matched ${match.name}`);
    if (match) {
      used.set(match.id, p.id);
      out.set(p.id, {
        assists: match.assists,
        yellows: match.yellows,
        reds: match.reds,
        fees: Math.round(match.fees / 1e6),
        peakValue: Math.round(match.peak / 1e6),
      });
    } else if (since > 0) unmatched.push({ id: p.id, since, candidate: match ? `${match.name} (${match.games})` : null });
  }
  return { stats: out, unmatched, loose };
}
