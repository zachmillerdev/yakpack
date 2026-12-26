// Puts screenshots where a pull request can show them, and prints the Markdown for its description:
//   node scripts/pr-images.mjs before-375.png after-375.png
// makes one table row, each picture headed by its file name. They go on their own branch, claude/screenshots, which never
// merges, so main doesn't fill up with pictures. (GitHub has no other way to add one from a script.) The repository is
// public, and so are they: only pictures of a local copy, with made-up names.
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const BRANCH = "claude/screenshots";
const RAW = "https://raw.githubusercontent.com/zachmillerdev/yakpack";

/** Adds the files to the branch, leaving the checkout as it is. Gives each one's address. */
export function upload(files, { cwd = process.cwd(), remote = "origin", tries = 3 } = {}) {
  const temp = mkdtempSync(join(tmpdir(), "pr-images-"));
  const env = { ...process.env, GIT_INDEX_FILE: join(temp, "index") };
  const git = (...args) => execFileSync("git", args, { cwd, env, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
  try {
    // Named by their contents too, so two pull requests' "after.png" don't clash.
    const added = files.map((file) => {
      if (!/^\.(png|jpe?g|gif|webp)$/i.test(extname(file))) throw new Error(`Not a picture: ${file}`);
      const hash = git("hash-object", "-w", "--", resolve(file));
      return { hash, path: `${hash.slice(0, 10)}-${basename(file).replace(/[^\w.-]/g, "-")}` };
    });
    for (let left = tries; ; left--) {
      const exists = git("ls-remote", "--heads", remote, BRANCH) !== "";
      if (exists) git("fetch", "-q", "--depth=1", remote, BRANCH);
      const parent = exists ? git("rev-parse", "FETCH_HEAD") : null;
      git("read-tree", parent ?? "--empty");
      for (const { hash, path } of added) git("update-index", "--add", "--cacheinfo", `100644,${hash},${path}`);
      const commit = git("commit-tree", git("write-tree"), ...(parent ? ["-p", parent] : []), "-m", "chore: add screenshots");
      try {
        git("push", "-q", remote, `${commit}:refs/heads/${BRANCH}`);
        return added.map(({ path }) => `${RAW}/${commit}/${path}`);
      } catch (e) {
        // Someone else may have added theirs in between: go again on top of it.
        if (left <= 1) throw e;
      }
    }
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
}

/** One table row of pictures, headed by their file names ("before-375.png": "before 375"). */
export function table(files, urls) {
  const names = files.map((f) => basename(f, extname(f)).replace(/[-_]+/g, " "));
  const row = (cells) => `| ${cells.join(" | ")} |`;
  return [row(names), row(names.map(() => "---")), row(urls.map((url, i) => `<img src="${url}" alt="${names[i]}">`))].join("\n");
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const files = process.argv.slice(2);
  if (!files.length) {
    console.error("Usage: node scripts/pr-images.mjs before.png after.png");
    process.exit(1);
  }
  console.log(table(files, upload(files)));
}
