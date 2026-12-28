// What each page downloads the first time, now and a week ago, for the weekly run: builds both and lists what grew by over
// 10% and 10 kB. Sizes are compressed, as visitors get them. Pictures and sounds count too, once each.
//   node scripts/page-sizes.mjs [--days 7]
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";

const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim();

/** Every page's code (by its source file) and every other file (by its name without the build's hash), in bytes. */
function sizes(dist) {
  const size = (file) => gzipSync(readFileSync(join(dist, file))).length;
  const pages = JSON.parse(readFileSync(join(dist, "page-files.json"), "utf8"));
  const html = readFileSync(join(dist, "index.html"), "utf8");
  const everyPage = [...new Set([...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map((m) => m[1]))];
  const total = (files) => files.reduce((sum, file) => sum + size(file), 0);
  const found = { "every page": total(everyPage) };
  for (const [page, files] of Object.entries(pages)) found[page] = total(files);
  for (const file of readdirSync(join(dist, "assets"))) {
    if (/\.(js|css|map)$/.test(file)) continue;
    const name = file.replace(/-[\w-]{8}(\.\w+)$/, "$1");
    found[name] = (found[name] ?? 0) + size(`assets/${file}`);
  }
  return found;
}

/** What grew enough to matter, worst first. New files are left out: they come with something new. */
export function grown(before, after) {
  return Object.keys(after)
    .filter((name) => before[name] != null && after[name] - before[name] > 10_000 && after[name] > before[name] * 1.1)
    .sort((a, b) => after[b] - before[b] - (after[a] - before[a]))
    .map((name) => `${name}: ${kb(before[name])} → ${kb(after[name])}`);
}
const kb = (bytes) => `${Math.round(bytes / 1000)} kB`;

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { values } = parseArgs({ options: { days: { type: "string", default: "7" } } });
  if (git("rev-parse", "--is-shallow-repository") === "true")
    git("fetch", "--quiet", `--shallow-since=${Number(values.days) + 30} days ago`, "origin", "main");
  const old = git("rev-list", "-1", `--before=${values.days} days ago`, "HEAD");
  const folder = ".wrangler/page-sizes";
  const build = (cwd, out) => execFileSync("npx", ["vite", "build", "--outDir", out, "--emptyOutDir"], { cwd, stdio: "ignore" });
  const clean = () => {
    if (existsSync(folder)) git("worktree", "remove", "--force", folder);
  };
  clean();
  try {
    git("worktree", "add", "--quiet", "--detach", folder, old);
    execFileSync("npm", ["ci", "--silent"], { cwd: folder, stdio: "ignore" });
    build(folder, "dist");
    build(".", ".wrangler/page-sizes-now");
    const [before, after] = [sizes(join(folder, "dist")), sizes(".wrangler/page-sizes-now")];
    const list = grown(before, after);
    console.log(`Since ${old.slice(0, 7)}, ${values.days} days ago. Every page: ${kb(before["every page"])} → ${kb(after["every page"])}.`);
    console.log(list.length ? list.join("\n") : "Nothing grew much.");
  } finally {
    clean();
    rmSync(".wrangler/page-sizes-now", { recursive: true, force: true });
  }
}
