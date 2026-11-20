// Reading a footballer's Wikipedia article (its wikitext): Premier League games and goals season by season, from the
// "Career statistics" (or "Playing statistics") club table, and Premier League titles from the Honours section.
// Used by build.mjs; kept on its own so tests can feed it bits of real articles.
//
// The tables are written by hand, so they vary a lot. What this copes with:
// - cells stretched over several rows or columns (rowspan, colspan): the club, and often the league, are written once
//   for many seasons;
// - the league before or after the season; a table with no league column at all (then a row counts if that club was in
//   the Premier League that season, which the other players' tables tell us: see `plClubs`);
// - formatting wrappers ({{nowrap|2002–03}}), footnotes, links, and rows written "||4||0".

const SEASON = /(\d{4})[–-](\d{2,4})/;

/** A cell's plain text: no footnotes, links reduced to their text, formatting wrappers unwrapped, other templates dropped. */
export function plain(text) {
  let c = text.replace(/<ref[^>]*\/>|<ref[^>]*>[\s\S]*?<\/ref>/g, "");
  for (let i = 0; i < 3; i++) c = c.replace(/\{\{(?:efn|refn|sfn|notetag|refn group|efn-lr|efn-ua)[^{}]*\}\}/gi, "");
  c = c.replace(/\[\[(?:[^|\]]*\|)?([^\]]*)\]\]/g, "$1").replace(/'''?/g, "");
  for (let i = 0; i < 3; i++)
    c = c.replace(/\{\{\s*(?:nowrap|nobr|small|big|center|nobold|resize|sort)\s*\|([^{}]*)\}\}/gi, (_, body) => body.split("|").at(-1));
  for (let i = 0; i < 3; i++) c = c.replace(/\{\{[^{}]*\}\}/g, "");
  return c.replace(/<[^>]+>/g, "").trim();
}

const ATTRS = /^\s*((?:\w+\s*=\s*(?:"[^"]*"|'[^']*'|\S+)\s*)+)\|(?!\|)/;

/** A cell's text, and how many rows and columns it covers. */
function cell(raw) {
  const m = raw.match(ATTRS);
  const attrs = m ? m[1] : "";
  const body = m ? raw.slice(m[0].length) : raw;
  const rows = Number(attrs.match(/rowspan\s*=\s*"?(\d+)/)?.[1] ?? 1);
  const cols = Number(attrs.match(/colspan\s*=\s*"?(\d+)/)?.[1] ?? 1);
  return { text: plain(body), rows, cols };
}

/** A wikitable as a grid of rows, with stretched cells filled in. Each cell is { head, text }. */
export function grid(table) {
  const rows = [];
  const pending = new Map(); // column → { text, head, left }
  // The first chunk holds the table's opening line and caption, which are skipped below, but can also hold the first
  // header row when there's no "|-" before it.
  for (const chunk of table.split("\n|-")) {
    const cells = [];
    for (const line of chunk.split("\n")) {
      const l = line.trimEnd();
      if (l.startsWith("|}") || l.startsWith("|+") || l.startsWith("{|")) continue;
      if (!l.startsWith("|") && !l.startsWith("!")) continue;
      const head = l[0] === "!";
      let body = l.slice(1);
      if (body.startsWith(l[0])) body = body.slice(1); // "||4||0" is the same as "|4||0"
      for (const raw of body.split(head ? /!!|\|\|/ : /\|\|/)) cells.push({ head, raw });
    }
    if (!cells.length) continue;
    const row = [];
    let col = 0;
    while (cells.length || pending.has(col)) {
      if (pending.has(col)) {
        const p = pending.get(col);
        row.push({ head: p.head, text: p.text });
        if (p.left <= 1) pending.delete(col);
        else p.left--;
        col++;
        continue;
      }
      const { head, raw } = cells.shift();
      const { text, rows: rs, cols } = cell(raw);
      for (let k = 0; k < cols; k++) {
        row.push({ head, text });
        if (rs > 1) pending.set(col, { text, head, left: rs - 1 });
        col++;
      }
    }
    rows.push(row);
  }
  return rows;
}

/** The club statistics table: under a statistics heading (not a managerial one), the "Club" subsection or its first table. */
export function clubTable(text) {
  for (const m of text.matchAll(/\n(==+)\s*([^=\n]*?)\s*\1\s*\n/g)) {
    if (!/statistic/i.test(m[2]) || /manag|coach/i.test(m[2])) continue;
    const rest = text.slice(m.index + m[0].length);
    const end = rest.search(/\n==[^=]/);
    const section = end < 0 ? rest : rest.slice(0, end);
    const t = section.match(/===\s*Club\s*===\s*(?:.*?\n)??(\{\|[\s\S]*?\n\|\})/) ?? section.match(/(\{\|[\s\S]*?\n\|\})/);
    if (t) return t[1];
  }
  return null;
}

const isPremierLeague = (t) => t === "Premier League" || t === "FA Premier League";
const seasonOf = (texts) => {
  for (const t of texts) {
    const m = t.match(SEASON);
    if (m) return Number(m[1]);
  }
  return null;
};
const clubOf = (texts) => texts[0].replace(/\s*\((?:loan|on loan)\)/i, "").trim();

/**
 * Premier League seasons from an article: [{ season: 2004 (for 2004–05), club, apps, goals }], [] if the table has no
 * Premier League rows, or null if there's no statistics table. `plClubs` ("club|2004" strings) lets a table with no league
 * column count rows for clubs that were in the Premier League that season.
 */
export function premierLeagueSeasons(text, plClubs) {
  const table = clubTable(text);
  if (!table) return null;
  const rows = grid(table);
  const heads = rows.filter((r) => r.every((c) => c.head));
  const hasDivision = heads.length < 2 || heads.slice(1).some((r) => r.some((c) => /^(division|league)$/i.test(c.text)));
  let leagueCol = null;
  if (!hasDivision && heads.length) {
    const top = heads[0].map((c) => c.text);
    if (top.includes("League")) leagueCol = top.indexOf("League");
  }
  const out = [];
  for (const row of rows) {
    if (row.every((c) => c.head)) continue;
    const texts = row.map((c) => c.text);
    const season = seasonOf(texts);
    if (season == null) continue;
    let hit = null;
    const i = texts.findIndex(isPremierLeague);
    // The games and goals follow, after the season if the table puts the league first.
    if (i >= 0)
      hit = texts
        .slice(i + 1, i + 4)
        .filter((t) => !SEASON.test(t))
        .slice(0, 2);
    else if (leagueCol != null && plClubs?.has(`${clubOf(texts)}|${season}`)) hit = texts.slice(leagueCol, leagueCol + 2);
    if (hit?.length === 2 && hit.every((t) => /^\d+$/.test(t)))
      out.push({ season, club: clubOf(texts), apps: Number(hit[0]), goals: Number(hit[1]) });
  }
  return out;
}

/**
 * The seasons (or years) an honour was won, from the Honours section, or null with no Honours section. `name` matches the
 * start of its line ("FA Cup:", "FA Cup (3):"), so "FA Cup runner-up" and "FA Community Shield" don't count. Only as a
 * player: a manager's or coach's honours (Arteta's Arsenal title) are left out.
 */
export function honours(text, name) {
  const m = text.match(/\n==\s*Honours\s*==([\s\S]*?)(?:\n==[^=]|$)/);
  if (!m) return null;
  const won = new Set();
  // Footnotes first: some run over several lines.
  const section = m[1].replace(/<ref[^>]*\/>|<ref[^>]*>[\s\S]*?<\/ref>/g, "");
  const start = new RegExp(`^(?:${name.source})(?:\\s*\\(\\d+\\))?\\s*:`, "i");
  let managing = false;
  for (const line of section.split("\n")) {
    const heading = line.match(/^\s*(?:=+\s*([^=]+?)\s*=+|'''([^']+)'''\s*$|;\s*(.+))\s*$/);
    if (heading) {
      const h = heading[1] ?? heading[2] ?? heading[3];
      if (/manag|coach|assistant|head of/i.test(h)) managing = true;
      else if (/^player|playing/i.test(h)) managing = false;
    }
    if (managing) continue;
    const l = plain(line).replace(/^[*:\s]+/, "");
    if (!start.test(l)) continue;
    const body = l.slice(l.indexOf(":") + 1).split(/runner/i)[0];
    const seasons = [...body.matchAll(new RegExp(SEASON, "g"))].map((s) => Number(s[1]));
    // Some awards are listed by year rather than season.
    const years = seasons.length ? seasons : [...body.matchAll(/\b(?:19|20)\d{2}\b/g)].map((y) => Number(y[0]));
    for (const y of years) won.add(y);
  }
  return [...won].sort();
}

/** Premier League titles, as the seasons won (2004 for 2004–05), or null with no Honours section. */
export const premierLeagueTitles = (text) => honours(text, /(?:FA )?Premier League/);

/** The other honours Offside counts, by name (as each starts its line in the Honours section). */
export const HONOURS = {
  clTitles: /(?:UEFA )?(?:Champions League|European Cup)/,
  faCups: /FA Cup/,
  leagueCups: /(?:Football League\/EFL Cup|Football League Cup|EFL Cup|League Cup)/,
  goldenBoots: /(?:FA )?Premier League Golden Boot/,
  pfa: /PFA (?:Players['’] )?Player of the Year/,
};

/**
 * From the club statistics table, over a whole career (every club and league): appearances and goals in European
 * competitions (the "Continental" or "Europe" columns), and goals in all competitions (the "Career total" row). Null with no
 * table; a stat is null when the table doesn't have it.
 */
export function careerTotals(text) {
  const table = clubTable(text);
  if (!table) return null;
  const rows = grid(table);
  const top = rows.find((r) => r.every((c) => c.head));
  const europeCol = top ? top.findIndex((c) => /continental|europe|uefa/i.test(c.text)) : -1;
  let europeApps = europeCol >= 0 ? 0 : null;
  let europeGoals = europeCol >= 0 ? 0 : null;
  let careerGoals = null;
  // A one-club career has no "Career total" row: its club's "Total" is the same thing.
  const totals = rows.filter((r) => r.some((c) => /^total$/i.test(c.text)) && r.some((c) => !c.head || /^\d/.test(c.text)));
  for (const row of rows) {
    const texts = row.map((c) => c.text);
    // The "Career total" row (often written as a header row): its last number is the goals.
    if (texts.some((t) => /career total/i.test(t))) {
      const nums = texts.filter((t) => /^\d[\d,]*$/.test(t));
      if (nums.length) careerGoals = Number(nums.at(-1).replace(/,/g, ""));
      continue;
    }
    if (europeCol < 0 || row.every((c) => c.head) || seasonOf(texts) == null) continue;
    const [apps, goals] = [texts[europeCol], texts[europeCol + 1]];
    if (/^\d+$/.test(apps ?? "")) europeApps += Number(apps);
    if (/^\d+$/.test(goals ?? "")) europeGoals += Number(goals);
  }
  if (careerGoals == null && totals.length === 1) {
    const nums = totals[0].map((c) => c.text).filter((t) => /^\d[\d,]*$/.test(t));
    if (nums.length) careerGoals = Number(nums.at(-1).replace(/,/g, ""));
  }
  // No "Career total" row at all: add up each season's total goals (the table's last column, when it's headed "Total").
  if (careerGoals == null && top && /total/i.test(top.at(-1)?.text ?? "")) {
    let sum = 0;
    let seasons = 0;
    for (const row of rows) {
      const texts = row.map((c) => c.text);
      if (row.every((c) => c.head) || seasonOf(texts) == null || texts.some((t) => /^total$/i.test(t))) continue;
      const last = texts.at(-1) ?? "";
      if (!/^\d+$/.test(last)) continue;
      sum += Number(last);
      seasons++;
    }
    if (seasons) careerGoals = sum;
  }
  return { europeApps, europeGoals, careerGoals };
}

/**
 * Senior international caps and goals, from the infobox (nationalteam1, nationalcaps1, nationalgoals1…), leaving out youth,
 * Olympic and B teams. A player who switched countries counts both.
 */
export function internationals(text) {
  // Written nationalteam1 or national_team1. The value runs to the line's end (a link's own "|" is part of it).
  const field = (name) =>
    new Map([...text.matchAll(new RegExp(`\\|\\s*national_?${name}(\\d+)\\s*=\\s*([^\\n]*)`, "g"))].map((m) => [m[1], m[2]]));
  const teams = field("team");
  const caps = field("caps");
  const goals = field("goals");
  let c = 0;
  let g = 0;
  for (const [i, team] of teams) {
    // Only a senior national team, by its link: "[[Wales national football team|Wales]]" (or "national soccer team", for
    // Australia and the US). Not England Schools, youth
    // teams ("national under-21 football team"), Great Britain's Olympic team or B teams.
    if (
      !/national (?:association |men's )?(?:football|soccer) team/i.test(team) ||
      /under-?\d|\bU-?\d{2}\b|olympic|\bB\b|youth|amateur/i.test(team)
    )
      continue;
    c += Number(plain(caps.get(i) ?? "").match(/\d+/)?.[0] ?? 0);
    g += Number(plain(goals.get(i) ?? "").match(/\d+/)?.[0] ?? 0);
  }
  return { caps: c, intlGoals: g };
}

const EUROPE = /UEFA|Europe|Champions League|Cup Winners|Intertoto|Europa|Fairs|Conference League/i;
const unlink = (s) => s.replace(/\[\[(?:[^|\]]*\|)?([^\]]*)\]\]/g, "$1");
/** "31+2" (starts + times on as a sub) → 33. */
const appsOf = (v) =>
  (v ?? "")
    .replace(/<[^>]+>|\{\{[^}]*\}\}|'''?/g, "")
    .split("+")
    .reduce((n, x) => n + (Number(x.trim()) || 0), 0);

/** The club-season articles a player's article links to: "2009–10 Everton F.C. season". */
export const seasonLinks = (text) => [
  ...new Set(
    [...text.matchAll(/\[\[((?:18|19|20)\d{2}[–-]\d{2,4} [^\]|#]*? season)(?:\||\]\])/g)].map((m) => m[1].replace(/^(\d{4})-/, "$1–")),
  ),
];

/**
 * A player's European games and goals in one club-season article ("2009–10 Everton F.C. season"), from its appearances
 * table: { apps: 0, goals: 0 } when they're in it but the club wasn't in Europe, or the club wasn't in Europe at all. Null when
 * the club was in Europe but the player can't be found (a loan, or a table we can't read).
 */
export function seasonEurope(article, title, name) {
  const isPlayer = (s) => s.includes(`[[${title}|`) || s.includes(`[[${title}]]`) || unlink(s).includes(name);
  // Template style: {{Efs start|League|FA Cup|League Cup|UEFA Cup}} then {{Efs player|no=3|name=[[X]]|…|apps|goals|apps|goals…}}.
  const start = article.match(/\{\{\s*(?:Efs|Extended football squad) start\s*\|([^\n]*)\}\}/i);
  if (start) {
    const comps = unlink(start[1])
      .split("|")
      .map((c) => c.trim())
      .filter((c) => c && !c.includes("="));
    for (const m of article.matchAll(/\{\{\s*(?:Efs|Extended football squad) player\s*\|([^\n]*)\}\}/gi)) {
      if (!isPlayer(m[1])) continue;
      const nums = unlink(m[1])
        .split("|")
        .map((x) => x.trim())
        .filter((x) => x && !x.includes("="));
      const out = { apps: 0, goals: 0 };
      comps.forEach((c, i) => {
        if (!EUROPE.test(c)) return;
        out.apps += appsOf(nums[i * 2]);
        out.goals += appsOf(nums[i * 2 + 1]);
      });
      return out;
    }
  }
  // Table style: competitions as column headings (League, FA Cup, UEFA Cup…) over Apps and Goals.
  for (const t of article.matchAll(/\n\{\|[\s\S]*?\n\|\}/g)) {
    if (!/Apps/i.test(t[0])) continue;
    let rows;
    try {
      rows = grid(t[0]);
    } catch {
      continue;
    }
    const top = rows.find((r) => r.every((c) => c.head));
    if (!top) continue;
    const row = rows.find((r) => !r.every((c) => c.head) && r.some((c) => c.text === name || c.text.endsWith(` ${name}`)));
    if (!row) continue;
    const out = { apps: 0, goals: 0 };
    top.forEach((c, i) => {
      if (!EUROPE.test(c.text) || (i > 0 && top[i - 1].text === c.text)) return;
      out.apps += appsOf(row[i]?.text);
      out.goals += appsOf(row[i + 1]?.text);
    });
    return out;
  }
  // Not in a table, and the club didn't play in Europe that season: nothing to add.
  const inEurope =
    /\{\{\s*(?:Efs|Extended football squad) start[^\n]*(?:UEFA|Europ|Champions League|Cup Winners|Intertoto|Fairs|Conference)/i.test(
      article,
    ) || /\[\[[^\]]*(?:UEFA (?:Cup|Champions|Europa|Cup Winners|Intertoto|Conference)|European Cup)[^\]]*\]\]/.test(article);
  return inEurope ? null : { apps: 0, goals: 0 };
}
