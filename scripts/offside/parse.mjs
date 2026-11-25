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

/** The league by any of its names: "FA Premier League" (1992–2007) and "Premiership" (its name in some tables). */
const isPremierLeague = (t) => /^(?:FA )?Premier(?: League|ship)$/.test(t);
const seasonOf = (texts) => {
  for (const t of texts) {
    const m = t.match(SEASON);
    if (m) return Number(m[1]);
  }
  return null;
};
/** Short or misspelt club names in some tables, and what they're called everywhere else. */
const CLUB_NAMES = {
  "AFC Bournemouth": "Bournemouth",
  Birmingham: "Birmingham City",
  Blackburn: "Blackburn Rovers",
  Bolton: "Bolton Wanderers",
  Huddersfield: "Huddersfield Town",
  "Queens ParkRangers": "Queens Park Rangers",
  Tottenham: "Tottenham Hotspur",
  TottenhamHotspur: "Tottenham Hotspur",
  "West Brom": "West Bromwich Albion",
  Wigan: "Wigan Athletic",
  Wolverhampton: "Wolverhampton Wanderers",
};
/** A row's club, by its usual name; "" when the table puts something else first (a season: the club's cell is missing). */
const clubOf = (texts) => {
  const club = texts[0]
    .replace(/\s*\((?:on )?loan[^)]*\)/i, "")
    .replace(/^\|/, "")
    .trim();
  return SEASON.test(club) ? "" : (CLUB_NAMES[club] ?? club);
};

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
  const lines = honourLines(text, name);
  return lines && [...new Set(lines.flat())].sort();
}

/**
 * How many times an honour was won, from the Honours section, or null with no Honours section. Unlike `honours`, each
 * title counts, even two in a year (an Apertura and a Clausura) or in the same season in different countries.
 */
export const honourCount = (text, name) => honourLines(text, name)?.reduce((n, line) => n + line.length, 0) ?? null;

/** For each Honours line that starts with `name`, the seasons (or years) it lists (see `honours`). */
function honourLines(text, name) {
  const m = text.match(/\n==\s*Honours\s*==([\s\S]*?)(?:\n==[^=]|$)/);
  if (!m) return null;
  const out = [];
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
    out.push(seasons.length ? seasons : [...body.matchAll(/\b(?:19|20)\d{2}\b/g)].map((y) => Number(y[0])));
  }
  return out;
}

/** Premier League titles, as the seasons won (2004 for 2004–05), or null with no Honours section. */
export const premierLeagueTitles = (text) => honours(text, /(?:FA )?Premier(?: League|ship)/);

/**
 * Top-flight league titles outside England, by how each league starts its line in an Honours section. Second tiers
 * ("Belgian First Division B", "Serie B") don't match, since the name must be followed by its count or a colon.
 */
export const LEAGUES_ABROAD = new RegExp(
  [
    "Serie A",
    "La Liga",
    "(?:[A-Z][a-z]+ )?Primera Divisi[oó]n(?: de Chile)?",
    "Categor[ií]a Primera A",
    "(?:Austrian (?:Football )?)?Bundesliga",
    "Ligue 1",
    "(?:French )?Division 1",
    "Eredivisie",
    "Primeira Liga",
    "S[üu]per Lig",
    "Scottish Premier (?:League|Division)",
    "Scottish Premiership",
    "Danish Superliga",
    "Super League Greece",
    "Alpha Ethniki",
    "Allsvenskan",
    "Belgian (?:Pro League|First Division(?: A)?)",
    "(?:Campeonato Brasileiro )?S[ée]rie A",
    "Swiss Super League",
    "Saudi Pro League",
    "Russian Premier League",
    "Serbian SuperLiga",
    "Czech First League",
    "Ukrainian Premier League",
    "Israeli Premier League",
    "Cypriot First Division",
    "Prva HNL",
    "Croatian First League",
    "Liga I",
    "Divizia A",
    "Tippeligaen",
    "Eliteserien",
    "A-League Championship",
    "Qatar Stars League",
    "Liga MX",
    "League of Ireland Premier Division",
    "Chinese Super League",
    "Ekstraklasa",
    "Nemzeti Bajnoks[aá]g I",
    "Egyptian Premier League",
    "K League 1",
    "J1 League",
    "Indian Super League",
    "Veikkausliiga",
    "MLS Cup",
  ].join("|"),
);

/** The other honours Offside counts, by name (as each starts its line in the Honours section). */
export const HONOURS = {
  clTitles: /(?:UEFA )?(?:Champions League|European Cup)/,
  faCups: /FA Cup/,
  leagueCups: /(?:Football League\/EFL Cup|Football League Cup|EFL Cup|League Cup)/,
  goldenBoots: /(?:FA )?Premier(?: League|ship) Golden Boot/,
  pfa: /PFA (?:Players['’] )?Player of the Year/,
};

/**
 * From the club statistics table, over a whole career (every club and league): appearances and goals in European
 * competitions (the "Continental" or "Europe" columns), and games and goals in all competitions (the "Career total" row). Null with no
 * table; a stat is null when the table doesn't have it.
 */
export function careerTotals(text) {
  const table = clubTable(text);
  if (!table) return null;
  const rows = grid(table);
  const top = rows.find((r) => r.every((c) => c.head));
  const heads = rows.filter((r) => r.every((c) => c.head));
  // The headings under the competitions ("Apps", "Goals"), if there's a second row of them (not a "Career total" row
  // written as a header).
  const sub = heads[1]?.length === top?.length && !heads[1].some((c) => /^!?\d/.test(c.text)) ? heads[1] : null;
  const europeCol = top ? top.findIndex((c) => /continental|europe|uefa/i.test(c.text)) : -1;
  let europeApps = europeCol >= 0 ? 0 : null;
  let europeGoals = europeCol >= 0 ? 0 : null;
  let careerGoals = null;
  let careerApps = null;
  let careerRow = false;
  // A one-club career has no "Career total" row: its club's "Total" is the same thing.
  const totals = rows.filter((r) => r.some((c) => /^total$/i.test(c.text)) && r.some((c) => !c.head || /^\d/.test(c.text)));
  for (const row of rows) {
    const texts = row.map((c) => c.text);
    // The "Career total" row (often written as a header row).
    // A blank one is the same as none.
    if (texts.some((t) => /career total/i.test(t)) && texts.some((t) => /\d/.test(t))) {
      careerRow = true;
      [careerApps, careerGoals] = totalsOf(texts, top, sub);
      continue;
    }
    if (europeCol < 0 || row.every((c) => c.head) || seasonOf(texts) == null || /career total/i.test(texts[0])) continue;
    const [apps, goals] = [texts[europeCol], texts[europeCol + 1]];
    if (/^\d+$/.test(apps ?? "")) europeApps += Number(apps);
    if (/^\d+$/.test(goals ?? "")) europeGoals += Number(goals);
  }
  // Only without a "Career total" row: when it's there but incomplete, the career's totals aren't known.
  if (!careerRow && totals.length === 1) {
    [careerApps, careerGoals] = totalsOf(
      totals[0].map((c) => c.text),
      top,
      sub,
    );
  }
  // No "Career total" row at all: add up each season's total goals (the table's last column, when it's headed "Total").
  if (!careerRow && careerGoals == null && top && /total/i.test(top.at(-1)?.text ?? "")) {
    let sum = 0;
    let apps = 0;
    let seasons = 0;
    for (const row of rows) {
      const texts = row.map((c) => c.text);
      if (row.every((c) => c.head) || seasonOf(texts) == null || texts.some((t) => /^total$/i.test(t))) continue;
      const last = texts.at(-1) ?? "";
      if (!/^\d+$/.test(last)) continue;
      sum += Number(last);
      apps += whole(texts.at(-2)) ?? 0;
      seasons++;
    }
    if (seasons) {
      careerGoals = sum;
      careerApps = apps;
    }
  }
  // Fewer games than goals: a table we've misread (often a goalkeeper's), so neither is known.
  if (careerApps != null && careerGoals != null && careerGoals > careerApps) careerApps = careerGoals = null;
  return { europeApps, europeGoals, careerApps, careerGoals };
}

/** "1,168" → 1168, "400+20" (starts and games on as a sub) → 420; null for anything else ("854+" or "?": not known in full). */
const whole = (t) =>
  /^\d[\d,]*(?:\+\d+)?$/.test(t ?? "")
    ? t
        .replace(/,/g, "")
        .split("+")
        .reduce((n, x) => n + Number(x), 0)
    : null;

/** A cell in a totals row: a number, 0 for a competition never played ("—"), or null when not known ("", "?"). */
const part = (t) => (/^(?:[—–-]|&[mn]dash;|n\/a)$/i.test(t ?? "") ? 0 : whole(t));

/**
 * A totals row's games and goals. With headings (a group like "League" or "Total" over "Apps" and "Goals"), from the
 * Total columns, or the competitions added up when the total is missing or can't be right (a typo like "4:0", or fewer
 * games than goals). Without them, its last number is the goals and the cell before it the games. Either is null when
 * some of it isn't known: "854+" or "32*" (some seasons missing), or blank cups and totals.
 */
function totalsOf(cells, top, sub) {
  // A stray "!" from a cell written "|!460".
  const texts = cells.map((t) => t.replace(/^!/, ""));
  if (texts.some((t) => /[+*]$|^\?$/.test(t))) return [null, null];
  // Each column's kind, from its heading: goals, or games ("Apps", "App", or blank before a Goals column).
  const kinds = sub?.map((c, i) =>
    /^goals$/i.test(c.text) ? "goals" : /^apps?\.?$/i.test(c.text) || (!c.text && /^goals$/i.test(sub[i + 1]?.text ?? "")) ? "apps" : null,
  );
  // Without those headings, or a row that doesn't line up with them: its last number is the goals, the cell before the games.
  if (!kinds || texts.length !== kinds.length || !top.some((c) => /^total$/i.test(c.text))) {
    // Blank at the end: the Total columns weren't filled in.
    if (!texts.at(-1)) return [null, null];
    const i = texts.findLastIndex((t) => /^\d[\d,]*$/.test(t));
    return i < 0 ? [null, null] : [whole(texts[i - 1]), whole(texts[i])];
  }
  const isTotal = (i) => /^total$/i.test(top[i].text);
  const written = (kind) => {
    const i = kinds.findIndex((k, j) => k === kind && isTotal(j));
    return i < 0 ? null : whole(texts[i]);
  };
  const sum = (kind) => {
    let n = 0;
    for (let i = 0; i < kinds.length; i++) {
      if (kinds[i] !== kind || isTotal(i)) continue;
      const v = part(texts[i]);
      if (v == null) return null;
      n += v;
    }
    return n;
  };
  let [apps, goals] = [written("apps"), written("goals")];
  // A total that's missing, or fewer games than goals (a typo): add up the competitions instead.
  if (apps == null || (goals != null && apps < goals)) apps = sum("apps");
  if (goals == null) goals = sum("goals");
  return [apps, goals];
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
/** "31+2" or "31(2)" (starts, and times on as a sub) → 33. */
const appsOf = (v) =>
  (v ?? "")
    .replace(/<[^>]+>|\{\{[^}]*\}\}|'''?/g, "")
    .replace(/\((\d+)\)/, "+$1")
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
  const comps = seasonComps(article, title, name);
  if (comps) {
    const out = { apps: 0, goals: 0 };
    for (const c of comps.filter((c) => EUROPE.test(c.comp))) {
      out.apps += c.apps;
      out.goals += c.goals;
    }
    return out;
  }
  // Not in a table, and the club didn't play in Europe that season: nothing to add. Which competitions it played is in the
  // season's infobox (cup1, cup2…); without one, any link to a European competition counts.
  const cups = [...article.matchAll(/\n\s*\|\s*cup\d\s*=([^\n]*)/gi)].map((m) => m[1]);
  const inEurope = cups.length
    ? cups.some((c) => EUROPE.test(c))
    : /\{\{\s*(?:Efs|Extended football squad) start[^\n]*(?:UEFA|Europ|Champions League|Cup Winners|Intertoto|Fairs|Conference)/i.test(
        article,
      ) || /\[\[[^\]]*(?:UEFA (?:Cup|Champions|Europa|Cup Winners|Intertoto|Conference)|European Cup)[^\]]*\]\]/.test(article);
  return inEurope ? null : { apps: 0, goals: 0 };
}

/**
 * A player's league games and goals in one club-season article (the first competition in its appearances table), or
 * null when they can't be found in it.
 */
export function seasonLeague(article, title, name) {
  const comps = seasonComps(article, title, name);
  return comps?.length ? { apps: comps[0].apps, goals: comps[0].goals } : null;
}

/** Whether a club-season article is for a Premier League season: its infobox's league, or its first competition. */
export const seasonInPremierLeague = (article) =>
  /\|\s*league\s*=[^\n]*Premier(?: League|ship)/i.test(article) && !/\|\s*league\s*=[^\n]*(?:Scottish|Welsh|Irish|Northern)/i.test(article);

/**
 * A player's row in a club-season article's appearances table: [{ comp, apps, goals }] for each competition, in the
 * table's order (the league first), or null when they aren't in it.
 */
function seasonComps(article, title, name) {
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
      return comps.map((comp, i) => ({ comp, apps: appsOf(nums[i * 2]), goals: appsOf(nums[i * 2 + 1]) }));
    }
  }
  // Table style: competitions as column headings (League, FA Cup, UEFA Cup…) over Apps and Goals.
  for (const t of article.matchAll(/\n\{\|[\s\S]*?\n\|\}/g)) {
    if (!/Apps|Goals/i.test(t[0])) continue;
    let rows;
    try {
      rows = grid(t[0]);
    } catch {
      continue;
    }
    const heads = rows.filter((r) => r.every((c) => c.head));
    const top = heads[0];
    // The row under the competitions, when it says which column is which ("Apps", "Goals"); some leave it blank.
    const sub = heads[1]?.some((c) => /apps|goals/i.test(c.text)) ? heads[1] : null;
    if (!top) continue;
    const row = rows.find((r) => !r.every((c) => c.head) && r.some((c) => c.text === name || c.text.endsWith(` ${name}`)));
    if (!row) continue;
    // Each competition starts where its heading does, over an "Apps" column.
    const comps = [];
    top.forEach((c, i) => {
      if (i > 0 && top[i - 1].text === c.text) return;
      const apps = sub && (/apps/i.test(sub[i]?.text ?? "") || (!sub[i]?.text && /goals/i.test(sub[i + 1]?.text ?? "")));
      if (sub ? !apps : top[i + 1]?.text !== c.text) return;
      if (/^total$/i.test(c.text)) return;
      comps.push({ comp: c.text, apps: appsOf(row[i]?.text), goals: appsOf(row[i + 1]?.text) });
    });
    // A squad list with no games in it: keep looking.
    if (comps.length) return comps;
  }
  return null;
}

/**
 * A player's club spells from their article's infobox (years1, clubs1, caps1…): the club's article and name, the years
 * ("1989–1998" → 1989 to 1998; "2006" → 2006 to 2006; "2019–" → to now), and the league games and goals the infobox gives.
 */
export function clubSpells(text) {
  // A field's value runs to the line's end, or to the next field on the same line ("| caps1 = 317").
  const field = (name) =>
    new Map(
      [...text.matchAll(new RegExp(`\\|\\s*${name}(\\d+)\\s*=\\s*([^\\n]*)`, "g"))].map((m) => [
        m[1],
        m[2].replace(/\s*\|\s*[a-z_]+\d*\s*=.*$|\s*\|\s*$/i, ""),
      ]),
    );
  const years = field("years");
  const clubs = field("clubs");
  const caps = field("caps");
  const goals = field("goals");
  const out = [];
  for (const [i, y] of years) {
    const club = clubs.get(i);
    const link = club?.match(/\[\[([^|\]]+)/)?.[1];
    const m = y.match(/(\d{4})\s*(?:[–-]\s*(\d{4})?)?/);
    if (!link || !m) continue;
    const from = Number(m[1]);
    const to = m[2] ? Number(m[2]) : /[–-]\s*$/.test(plain(y)) ? new Date().getFullYear() : from;
    const n = (v) => plain(v ?? "").match(/^\(?(\d+)/)?.[1];
    const name = plain(club)
      .replace(/^→\s*/, "")
      .replace(/\s*\((?:on )?loan\)/i, "")
      .trim();
    out.push({
      link: link.trim(),
      club: CLUB_NAMES[name] ?? name,
      from,
      to,
      apps: n(caps.get(i)) == null ? null : Number(n(caps.get(i))),
      goals: n(goals.get(i)) == null ? null : Number(n(goals.get(i))),
    });
  }
  return out;
}

/** "1995–96", "1999–2000": a season by the year it started. */
export const seasonName = (y) => `${y}–${y === 1999 ? 2000 : String(y + 1).slice(2)}`;

/** "{{sortname|Edu||dab=footballer, born 1978}}" → "Edu (footballer, born 1978)": the article a sortname links to. */
function sortnameTitle(body) {
  const parts = body.split("|").map((x) => x.trim());
  const named = Object.fromEntries(parts.filter((x) => x.includes("=")).map((x) => x.split(/=(.*)/).slice(0, 2)));
  const [first = "", last = "", link = ""] = parts.filter((x) => !x.includes("="));
  if (named.link || link) return named.link || link;
  const name = [first, last].filter(Boolean).join(" ");
  return named.dab ? `${name} (${named.dab})` : name;
}

/** Every Premier League Player of the Month award, as the winner's article title (shared awards count for both). */
export function playerOfTheMonth(article) {
  const m = article.match(/\n==\s*List of winners\s*==([\s\S]*?)\n==[^=]/);
  if (!m) return [];
  return [...m[1].matchAll(/\{\{\s*sortname\s*\|([^}]*)\}\}/gi)].map((x) => sortnameTitle(x[1]));
}

/**
 * Every pick for the PFA Premier League Team of the Year, as the player's article title, from a decade's article
 * ("PFA Team of the Year (2000s)"). Only the Premier League team: not the lower divisions, the women's, or the First
 * Division before 1992.
 */
export function teamOfTheYear(article) {
  const out = [];
  for (const m of article.matchAll(/\n====\s*(?:FA )?Premier League\s*====\s*\n([\s\S]*?)(?=\n===|$)/g))
    for (const row of m[1].matchAll(/!\s*scope="?row"?\s*\|[^\n]*?\[\[([^|\]]+)/g)) out.push(row[1].trim());
  return out;
}

/** An infobox field's raw value (`| position = …`), up to the line's end, or null. */
const infobox = (text, name) => text.match(new RegExp(`\\|[ \\t]*${name}[ \\t]*=[ \\t]*([^\\n]*)`))?.[1].trim() || null;

/**
 * A player's nations, as codes from `table` (src/games/offside/nations.json): from their nationality categories
 * ("Spanish footballers", "American soccer players") and the senior national teams in their infobox, so a player born in
 * one country who played for another counts for both. Club categories and nations not in the table are left out.
 */
export function nations(text, table) {
  const byCategory = new Map(table.flatMap((n) => n.categories.map((c) => [c, n.code])));
  const byTeam = new Map(table.flatMap((n) => n.teams.map((t) => [t, n.code])));
  const out = new Set();
  for (const m of text.matchAll(
    /\[\[Category:([^\]|]+?) (?:men's )?(?:association footballers|footballers|soccer players)(?:\|[^\]]*)?\]\]/g,
  )) {
    const code = byCategory.get(m[1].trim());
    if (code) out.add(code);
  }
  for (const m of text.matchAll(/\|\s*national_?team\d+\s*=\s*\[\[([^|\]]+?) national (?:association |men's )?(?:football|soccer) team/g)) {
    if (/under-?\d|\bU-?\d{2}\b|olympic|\bB\b|youth|amateur/i.test(m[1])) continue;
    const code = byTeam.get(m[1].replace(/ men's$/, "").trim());
    if (code) out.add(code);
  }
  return [...out].sort();
}

/**
 * A player's main position (the first in their infobox), as letters: G (goalkeeper), D (defender), M (midfielder), F
 * (forward). A winger is both a midfielder and a forward. Empty when the infobox doesn't say.
 */
export function positions(text) {
  // The main position: the first listed ("Striker, centre-back" is a forward).
  const v = plain(infobox(text, "position") ?? "")
    .toLowerCase()
    .split(/,|\/|\band\b|\bor\b|<br|\n/)[0];
  const out = new Set();
  if (/goal\s*keeper|keeper/.test(v)) out.add("G");
  if (/defender|back\b|centre[- ]half|sweeper|libero/.test(v)) out.add("D");
  if (/midfield|winger|wide/.test(v)) out.add("M");
  if (/forward|striker|winger/.test(v)) out.add("F");
  return ["G", "D", "M", "F"].filter((p) => out.has(p)).join("");
}

/** The year a player was born, from their infobox's birth date, or null. */
export function birthYear(text) {
  const y = (infobox(text, "birth_date") ?? "").match(/\b(18[6-9]\d|19\d{2}|20[0-2]\d)\b/);
  return y ? Number(y[1]) : null;
}

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

/**
 * The day of the year a player was born, as month × 100 + day (1024 for 24 October), from their infobox's birth date
 * ({{birth date and age|1985|10|24}}, or written out: "24 October 1985", "October 24, 1985"), or null.
 */
export function birthMonthDay(text) {
  const v = infobox(text, "birth_date") ?? "";
  const t = v.match(/\|\s*(?:18|19|20)\d{2}\s*\|\s*(\d{1,2})\s*\|\s*(\d{1,2})\b/);
  if (t) return Number(t[1]) * 100 + Number(t[2]);
  const written =
    v.match(/\b(\d{1,2})\s+([A-Za-z]{3})[a-z]*\.?,?\s+(?:18|19|20)\d{2}/) ??
    v.match(/\b([A-Za-z]{3})[a-z]*\.?\s+(\d{1,2}),?\s+(?:18|19|20)\d{2}/);
  if (!written) return null;
  const [day, month] = /^\d/.test(written[1]) ? [written[1], written[2]] : [written[2], written[1]];
  const m = MONTHS.indexOf(month.toLowerCase());
  return m < 0 ? null : (m + 1) * 100 + Number(day);
}

/** A player's height in centimetres, from their infobox (written in metres, centimetres, or feet and inches), or null. */
export function heightCm(text) {
  const v = (infobox(text, "height") ?? "").replace(/<ref[^>]*\/>|<ref[^>]*>[\s\S]*?(?:<\/ref>|$)/g, "");
  let cm = null;
  const m = v.match(/m\s*=\s*(\d\.\d{1,2})/) ?? v.match(/(\d\.\d{1,2})\s*(?:\|\s*)?m\b/);
  const ftIn =
    v.match(/ft\s*=\s*(\d)\s*\|\s*in\s*=\s*(\d+(?:\.\d+)?)/) ??
    v.match(/(\d)\s*\|\s*ft\s*\|\s*(\d+(?:\.\d+)?)\s*\|\s*in/) ??
    v.match(/(\d)\s*(?:ft|feet|′|')\s*(\d+(?:\.\d+)?)\s*(?:in|inches|″|")/);
  const c = v.match(/(\d{3})\s*(?:\|\s*)?cm/);
  if (m) cm = Number(m[1]) * 100;
  else if (ftIn) cm = (Number(ftIn[1]) * 12 + Number(ftIn[2])) * 2.54;
  else if (c) cm = Number(c[1]);
  return cm && cm >= 150 && cm <= 210 ? Math.round(cm) : null;
}

/**
 * Who played in a match, from its line-up tables (in a World Cup knockout-stage or final article): each row's linked
 * player, as written in the link (a redirect, sometimes). Starters count, and substitutes only if they came on
 * ({{subon}}): some articles list the unused ones too.
 */
export function lineup(text) {
  const out = new Set();
  let bench = false;
  for (const line of text.split("\n")) {
    if (line.startsWith("{|")) bench = false;
    else if (/'''\s*(?:Substitut|Manager|Coach|Head coach)/i.test(line)) bench = true;
    // |GK ||'''1''' ||[[Hugo Lloris]] (or the position as {{abbr|LB|Left-back}})
    const m = line.match(/^\|\s*(?:\{\{\s*abbr\s*\|\s*[A-Z]{2,3}\s*\|[^}]*\}\}|[A-Z]{2,3})\s*\|\|[^|]*\|\|\s*(?:'')?\[\[([^\]|#]+)/);
    if (m && (!bench || /\{\{\s*sub\s*on/i.test(line))) out.add(m[1].trim());
  }
  return [...out];
}

/**
 * The matches under a level-2 heading ("==Semi-finals=="): each ===match=== section's text, and the match's own
 * article when it has one ({{main|Brazil v Germany (2014 FIFA World Cup)}}), where its line-ups are then.
 */
export function matches(article, heading) {
  const m = article.match(new RegExp(`\\n==\\s*${heading.source}\\s*==[^\\n]*\\n([\\s\\S]*?)(?=\\n==[^=]|$)`, "i"));
  if (!m) return [];
  return m[1]
    .split(/\n(?====[^=])/)
    .filter((s) => s.startsWith("==="))
    .map((text) => ({ text, main: text.match(/\{\{\s*main(?: article)?\s*\|\s*([^|}]+)/i)?.[1].trim() ?? null }));
}
