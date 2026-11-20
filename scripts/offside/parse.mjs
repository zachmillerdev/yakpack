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
  for (const chunk of table.split("\n|-").slice(1)) {
    const cells = [];
    for (const line of chunk.split("\n")) {
      const l = line.trimEnd();
      if (l.startsWith("|}") || l.startsWith("|+")) continue;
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

/** Premier League titles from the Honours section, as the seasons won (2004 for 2004–05), or null with no Honours section. */
export function premierLeagueTitles(text) {
  const m = text.match(/\n==\s*Honours\s*==([\s\S]*?)(?:\n==[^=]|$)/);
  if (!m) return null;
  const seasons = new Set();
  // Footnotes first: some run over several lines.
  const section = m[1].replace(/<ref[^>]*\/>|<ref[^>]*>[\s\S]*?<\/ref>/g, "");
  let managing = false;
  for (const line of section.split("\n")) {
    // A title won as a manager or coach (Arteta's Arsenal) isn't a player's title.
    const heading = line.match(/^\s*(?:=+\s*([^=]+?)\s*=+|'''([^']+)'''\s*$|;\s*(.+))\s*$/);
    if (heading) {
      const h = heading[1] ?? heading[2] ?? heading[3];
      if (/manag|coach|assistant|head of/i.test(h)) managing = true;
      else if (/^player|playing/i.test(h)) managing = false;
    }
    if (managing) continue;
    const l = plain(line).replace(/^[*:\s]+/, "");
    // "Premier League: 2003–04, 2004–05" or "Premier League (2): …", but not "Premier League Golden Boot" or "… runner-up".
    if (!/^(?:FA )?Premier League(?:\s*\(\d+\))?\s*:/i.test(l)) continue;
    const won = l.slice(l.indexOf(":") + 1).split(/runner/i)[0];
    for (const s of won.matchAll(new RegExp(SEASON, "g"))) seasons.add(Number(s[1]));
  }
  return [...seasons].sort();
}
