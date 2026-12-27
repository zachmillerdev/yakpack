// For a bug fix that could automerge: runs its tests against the code as it was. At least one has to fail there, or
// the test doesn't show the bug. (That they pass with the fix is the usual checks' job.)
//   node scripts/automerge/proof.mjs <base commit>     (changes the checked-out files: for CI)
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, rmSync } from "node:fs";
import { classify, isTestHelper } from "./scope.mjs";
import { run } from "./github.mjs";

const { PR_TITLE: title = "", PR_BODY: body = "", PR_BRANCH: branch = "" } = process.env;
const base = run("git", "merge-base", process.argv[2], "HEAD");
const names = Object.fromEntries(
  run("git", "diff", "--no-renames", "--name-status", base, "HEAD")
    .split("\n")
    .filter(Boolean)
    .map((l) => l.split("\t").toReversed()),
);
const files = run("git", "diff", "--no-renames", "--numstat", base, "HEAD")
  .split("\n")
  .filter(Boolean)
  .map((l) => {
    const [additions, deletions, filename] = l.split("\t");
    return {
      filename,
      status: { A: "added", D: "removed" }[names[filename]] ?? "modified",
      additions: Number(additions) || 0,
      deletions: Number(deletions) || 0,
      patch: run("git", "diff", base, "HEAD", "--", filename),
    };
  });

if (classify({ title, body, branch, files }).category !== "fix") {
  console.log("Not an automerge bug fix: nothing to prove.");
  process.exit(0);
}

const tests = files.filter((f) => /\.(test|spec)\.ts$/.test(f.filename));
if (!tests.length) {
  console.log("A small correction to a game's words or facts, with no test: nothing to prove.");
  process.exit(0);
}
const unit = tests.filter((f) => f.filename.endsWith(".test.ts"));
const e2e = tests.filter((f) => f.filename.endsWith(".spec.ts"));

/** Put files back to how they were before the pull request. */
function undo(list) {
  for (const f of list) {
    if (f.status === "added") rmSync(f.filename);
    else run("git", "checkout", base, "--", f.filename);
  }
}

/** Run a test command that writes a JSON report, and read it. */
function report(file, args, env = {}) {
  rmSync(file, { force: true });
  spawnSync("npx", args, { stdio: "inherit", env: { ...process.env, ...env } });
  return existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : null;
}

// Helpers stay: without a new one, a test would fail whether or not it shows the bug.
undo(files.filter((f) => !tests.includes(f) && !isTestHelper(f.filename)));
let failed = 0;
if (unit.length) {
  const out = ".wrangler/proof-unit.json";
  failed += report(out, ["vitest", "run", ...unit.map((f) => f.filename), "--reporter=json", `--outputFile=${out}`])?.numFailedTests ?? 0;
}
if (!failed && e2e.length) {
  // The build type-checks unit tests, and new ones may not fit the old code.
  undo(unit);
  const out = ".wrangler/proof-e2e.json";
  const result = report(out, ["playwright", "test", ...e2e.map((f) => f.filename), "--reporter=json"], {
    PLAYWRIGHT_JSON_OUTPUT_FILE: out,
  });
  failed += result?.stats.unexpected ?? 0;
}

if (failed) console.log(`Proven: ${failed} of its tests fail without the fix.`);
else {
  console.error("Not proven: its tests pass, or couldn't run, without the fix.");
  process.exit(1);
}
