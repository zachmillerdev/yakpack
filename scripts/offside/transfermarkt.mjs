// Reading transfermarkt-datasets (https://github.com/dcaribou/transfermarkt-datasets, CC0), Offside's only source. Its
// CSV files are downloaded once into .cache/transfermarkt/ (about 230 MB; --refresh downloads them again). It has every
// game of the big five leagues and the Champions League from 2012–13, and stopped updating in July 2026, so it ends with
// 2025–26.
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

const BASE = "https://pub-e682421888d945d684bcae8890b0ec20.r2.dev/data";
const FILES = ["players", "appearances", "transfers", "games", "game_lineups", "game_events"];
/** The first season with every game (2012 for 2012–13), and the last. */
export const FIRST_SEASON = 2012;
export const LAST_SEASON = 2025;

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
export function* rows(file) {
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
