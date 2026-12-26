// Copies the site's Google Fonts into src/styles/fonts/, with the @font-face rules in src/styles/fonts.css, so pages
// get their fonts from yakpack.fun: no second site to connect to before the page can show, and the build names each file
// after its contents, so browsers keep them for a year. All of them are under the SIL Open Font License (OFL.txt).
//
// To add or change a font, edit FAMILIES (Google Fonts' css2 syntax) and run: node scripts/fonts.mjs
import { mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";

const FAMILIES = [
  "Bricolage+Grotesque:opsz,wght@12..96,500;12..96,700;12..96,800",
  "IBM+Plex+Sans:wght@400;500;600",
  "IBM+Plex+Mono:wght@400;500",
  "Caveat:wght@600;700",
  "Oswald:wght@500;600;700",
  "Fredoka:wght@500;600;700",
  "Quicksand:wght@500;600;700",
  "Rubik:wght@500;600;700;800",
  "Righteous",
  "DM+Sans:wght@400;500;600;700",
  "DM+Mono:wght@500",
];
const URL = `https://fonts.googleapis.com/css2?${FAMILIES.map((f) => `family=${f}`).join("&")}&display=swap`;
/** Google picks the file format by browser: this one gets WOFF2, which every browser the site supports (TVs too) reads. */
const USER_AGENT = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";
const DIR = "src/styles/fonts";

const css = await (await fetch(URL, { headers: { "user-agent": USER_AGENT } })).text();
mkdirSync(DIR, { recursive: true });
for (const file of readdirSync(DIR)) if (file.endsWith(".woff2")) rmSync(`${DIR}/${file}`);

// Google's CSS is one rule per family, weight and set of characters (latin, latin-ext, cyrillic...), each after a
// comment naming the set. Weights of a variable font share one file.
const names = new Map(); // Google's file address → our file name
let out = "";
for (const [, subset, rule] of css.matchAll(/\/\* ([\w-]+) \*\/\s*(@font-face \{[^}]*\})/g)) {
  const family = /** @type {RegExpMatchArray} */ (rule.match(/font-family: '([^']+)'/))[1];
  const weight = /** @type {RegExpMatchArray} */ (rule.match(/font-weight: (\d+)/))[1];
  const url = /** @type {RegExpMatchArray} */ (rule.match(/url\((https:[^)]+)\)/))[1];
  if (!names.has(url)) {
    const slug = family.toLowerCase().replace(/ /g, "-");
    const taken = [...names.values()].some((n) => n.startsWith(`${slug}-${subset}.`));
    const name = taken ? `${slug}-${subset}-${weight}.woff2` : `${slug}-${subset}.woff2`;
    const file = await fetch(url);
    if (!file.ok) throw new Error(`${url}: ${file.status}`);
    writeFileSync(`${DIR}/${name}`, Buffer.from(await file.arrayBuffer()));
    names.set(url, name);
  }
  out += `/* ${subset} */\n${rule.replace(url, `./fonts/${names.get(url)}`)}\n`;
}

// Each font's license, which has to travel with the files.
let licenses = "";
for (const family of FAMILIES) {
  const name = family.split(":")[0].replace(/\+/g, " ");
  const url = `https://raw.githubusercontent.com/google/fonts/main/ofl/${name.toLowerCase().replace(/ /g, "")}/OFL.txt`;
  const license = await fetch(url);
  if (!license.ok) throw new Error(`${url}: ${license.status}`);
  licenses += `${"=".repeat(20)} ${name} ${"=".repeat(20)}\n\n${(await license.text()).trim()}\n\n`;
}
writeFileSync(`${DIR}/OFL.txt`, licenses);

writeFileSync(
  "src/styles/fonts.css",
  `/* Made by scripts/fonts.mjs from Google Fonts: don't edit by hand. Each font is split by the characters it covers
   (unicode-range), and browsers download only the files for text a page actually shows. */\n${out}`,
);
console.log(`${names.size} files, ${(out.match(/@font-face/g) ?? []).length} rules`);
