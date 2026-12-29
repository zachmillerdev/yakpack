import { readdirSync, readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { BUNDLED, approvedByZach, classify, depsProblem, mainIsProtected, turnedOn } from "./scope.mjs";

const file = (filename, more = {}) => ({
  filename,
  status: "modified",
  additions: 5,
  deletions: 2,
  patch: "+const a = 1;\n-const a = 2;",
  ...more,
});
const pr = (files, more = {}) => ({ title: "fix(slice): stop the timer", body: "", branch: "claude/x", files, ...more });
const unitTest = file("src/games/slice/match.test.ts");
const sliceData = file("src/games/slice/categories.ts", { patch: '-      { id: "a", value: 1 },\n+      { id: "a", value: 2 },' });
const sourced = { title: "fix(slice): update cities", body: "https://example.com/census" };

const lock = (version, more = {}) => ({ packages: { "": {}, "node_modules/vite": { version, integrity: version, ...more } } });
const deps = (from, to, more) => ({
  before: { pkg: { name: "yakpack", devDependencies: { vite: from } }, lock: lock(from.replace("^", "")) },
  after: { pkg: { name: "yakpack", devDependencies: { vite: to } }, lock: lock(to.replace("^", ""), more) },
});
const packages = [file("package.json"), file("package-lock.json", { patch: undefined })];

const shot = (when) => `<img src="https://raw.githubusercontent.com/zachmillerdev/yakpack/${"a".repeat(40)}/0123456789-${when}-375.png">`;
const css = file("src/games/wildcard/Wildcard.module.css");
const looks = { title: "fix(wildcard): fit long names", body: `${shot("before")} ${shot("after")}` };
const animals = file("scripts/wildcard/animals.mjs", { patch: '+  "Kudu",' });
const builtAnimals = file("src/games/wildcard/data/animals.json", { patch: undefined });
const wildcardRules = (patch) => file("scripts/wildcard/categories.mjs", { patch });
const animalTest = file("src/games/wildcard/data.test.ts");
const question = (patch) => file("src/games/ballpark/questions.ts", { patch });
const questionTest = file("src/games/ballpark/questions.test.ts");
const hivemind = (patch) => file("src/games/hivemind/categories.ts", { patch });
const betcha = (patch) => file("src/games/betcha/categories.ts", { patch });
const fact = { title: "fix(ballpark): correct Chicago's population", body: "From https://www.census.gov/chicago" };

test("what can automerge", () => {
  /** @type {[string, any][]} */
  const cases = [
    ["tests", pr([unitTest, file("e2e/slice.spec.ts")])],
    ["tests", pr([file("e2e/helpers.ts")], { title: "test: close each test's players" })],
    ["tests", pr([file("e2e/layout.ts"), file("worker/test/rooms.ts"), unitTest])],
    ["docs", pr([file(".claude/playtests/hivemind.md")])],
    ["fix", pr([file("src/games/slice/components/Room.tsx"), file("e2e/slice.spec.ts"), file("e2e/layout.ts")])],
    ["fix", pr([hivemind('-  "A smell",\n+  "A smell that makes you hungry",')], { title: "fix(hivemind): reword a category" })],
    ["fix", pr([betcha('-  { id: "nfl", title: "NFL" },\n+  { id: "nfl", title: "NFL teams" },'), unitTest])],
    ["docs", pr([file("README.md")])],
    ["docs", pr([file("docs/slice.md")])],
    ["fix", pr([file("src/lib/data/countries.ts", { patch: "-  population: 7,\n+  population: 8," }), questionTest], fact)],
    ["fix", pr([file("src/games/slice/components/Room.tsx"), unitTest, file("README.md")])],
    ["fix", pr([file("worker/slice-room.ts"), file("e2e/slice.spec.ts")])],
    ["fix", pr([css, file("e2e/wildcard.spec.ts")], looks)],
    ["fix", pr([file("src/games/slice/components/Room.tsx", { additions: 390 }), unitTest])],
    ["fix", pr([animals, builtAnimals, animalTest], { ...fact, title: "fix(wildcard): count kudu" })],
    ["fix", pr([question("-    answer: 7,\n+    answer: 8,"), questionTest], fact)],
    ["fix", pr([question('-  { id: "a", answer: 7 },\n+  { id: "a", answer: 8 },'), questionTest], fact)],
    ["fix", pr([file("src/games/slice/components/Room.tsx"), file("e2e/slice.spec.ts"), file("e2e/helpers.ts")])],
    ["fix", pr([question('-    note: "The most is 12.",\n+    note: "Among men, the most is 12.",')], fact)],
    ["fix", pr([file("scripts/her-name/build.mjs"), file("src/games/her-name/data/featured.json"), animalTest], fact)],
    ["fix", pr([wildcardRules('-  ["bat", "Bats", x],\n+  ["bat", "Bat", x],'), builtAnimals, animalTest], fact)],
    ["fix", pr([file("worker/errors.ts"), file("src/lib/errors.ts"), unitTest])],
    ["fix", pr([file("worker/index.ts"), file("worker/room-routes.ts"), file("worker/daily-routes.ts"), unitTest])],
    ["fix", pr([file("src/games/betcha/protocol.ts"), unitTest])],
    ["slice-data", pr([sliceData, file("src/games/slice/retired.ts", { patch: '+    topic: "cities",' })], sourced)],
    ["deps", pr(packages, { title: "chore: update vite", deps: deps("^8.3.7", "^8.3.9") })],
  ];
  for (const [category, p] of cases) expect(classify(p), category).toEqual({ category, reasons: [] });
});

test("what needs Zach", () => {
  const code = file("src/games/slice/components/Room.tsx");
  const cases = {
    "someone else's branch": pr([unitTest], { branch: "zach/x" }),
    "no files": pr([]),
    "a fix without a test": pr([code]),
    "a feature": pr([code, unitTest], { title: "feat(slice): add hearts" }),
    "a big fix": pr([file(code.filename, { additions: 401 }), unitTest]),
    "a migration": pr([file("migrations/0012_x.sql"), unitTest]),
    "sign-in": pr([file("worker/auth.ts"), unitTest]),
    "the site's security": pr([file("worker/http.ts"), unitTest]),
    "a new address": pr([file("worker/index.ts"), unitTest], { title: "feat(worker): add an address" }),
    "more paid runs a day": pr([
      file("worker/errors.ts", { patch: "-export const MAX_CRASHES_A_DAY = 3;\n+export const MAX_CRASHES_A_DAY = 20;" }),
      unitTest,
    ]),
    "a helper that checks less": pr([file("e2e/layout.ts", { additions: 1, deletions: 9 })]),
    "how the tests are run": pr([file("playwright.config.ts")]),
    "a new Hivemind category": pr([hivemind('+  "A smell",'), unitTest]),
    "a removed Hivemind category": pr([hivemind('-  "A smell",'), unitTest]),
    "a new Betcha category": pr([betcha('+  { id: "nfl", title: "NFL teams" },'), unitTest]),
    "how Claude playtests": pr([file(".claude/agents/playtester.md")]),
    "a helper that skips tests": pr([
      file("src/games/slice/components/Room.tsx"),
      file("e2e/slice.spec.ts"),
      file("e2e/helpers.ts", { patch: "+  test.skip();" }),
    ]),
    "paid grading": pr([file("worker/grade.ts"), unitTest]),
    "the site's setup": pr([file("wrangler.toml")]),
    "the checks": pr([file(".github/workflows/test.yml")]),
    "the automerge rules, with their tests": pr([file("scripts/automerge/scope.mjs"), file("scripts/automerge/scope.test.mjs")]),
    "Claude's instructions": pr([file("CLAUDE.md")]),
    "a new look": pr([css, animalTest], { ...looks, title: "feat(wildcard): new cards" }),
    "a new look with no test": pr([css], looks),
    "a new look with no screenshots": pr([css, animalTest], { ...looks, body: null }),
    "a new look with only one screenshot": pr([css, animalTest], { ...looks, body: `before ${shot("after")}` }),
    "styles outside the site": pr([file("scripts/tv/x.css"), unitTest], looks),
    "game rules": pr([file("src/games/ballpark/scoring.ts"), unitTest]),
    "a fact without a source": pr([question("+    answer: 8,"), questionTest], { ...fact, body: `See https://github.com/x ${looks.body}` }),
    "a country without a source": pr([file("src/lib/data/countries.ts"), questionTest], { ...fact, body: "" }),
    "a long correction without a test": pr([file("src/games/ballpark/questions.ts", { additions: 9 })], fact),
    "a small correction without a source": pr([question("+    answer: 8,")], { ...fact, body: null }),
    "code in a question's file without a test": pr([question("+  if (a) b();")], fact),
    "a small script change without a test": pr([animals], fact),
    "how fame makes points": pr([file("scripts/wildcard/fame.mjs"), builtAnimals, animalTest], fact),
    "a new Wildcard category": pr([wildcardRules('+  ["moth", "Moth", (c) => c.g("Moth")],'), builtAnimals, animalTest], fact),
    "a retired Wildcard category": pr([wildcardRules('+export const RETIRED = ["bat"];'), builtAnimals, animalTest], fact),
    "one over several lines": pr(
      [wildcardRules('+  [\n+    "moth",\n+    "Moth",\n+    (c) => 1,\n+  ],'), builtAnimals, animalTest],
      fact,
    ),
    "a new question": pr([question('+    id: "new",'), questionTest], fact),
    "a question swapped for another": pr([question('-    id: "a",\n+    id: "b",'), questionTest], fact),
    "a retired question": pr([question("+    retired: true,"), questionTest], fact),
    "questions too long to read": pr([question(undefined), questionTest], fact),
    "built data on its own": pr([builtAnimals, animalTest], fact),
    "built data with another game's list": pr([file("src/games/her-name/data/women.json"), animals, animalTest], fact),
    "Dibs' grids": pr([file("src/games/dibs/data/grids.json"), unitTest], fact),
    "who counts as a woman": pr([file("scripts/her-name/people.mjs"), unitTest], fact),
    "paid ratings": pr([file("scripts/wildcard/known.json"), animalTest], fact),
    "an unlisted file": pr([file("vite.config.ts"), unitTest]),
    "a file moved out of a protected place": pr([file("src/a.ts", { previous_filename: "worker/auth.ts" }), unitTest]),
    "a deleted test": pr([file(unitTest.filename, { status: "removed" })]),
    "fewer tests": pr([file(unitTest.filename, { additions: 1, deletions: 9 })]),
    "a skipped test": pr([file(unitTest.filename, { patch: '+test.skip("x", () => {});' })]),
    "Slice numbers without a source": pr([sliceData], { ...sourced, body: null }),
    "a new Slice category": pr([file(sliceData.filename, { patch: '+    topic: "cities",' })], sourced),
    "Slice code": pr([file(sliceData.filename, { patch: "+export function pick() {" })], sourced),
    "a Slice change too big to read": pr([file(sliceData.filename, { patch: undefined })], sourced),
    "a major update": pr(packages, { deps: deps("^8.3.7", "^9.0.0") }),
    "a minor update below 1.0": pr(packages, { deps: deps("^0.3.7", "^0.4.0") }),
    "a downgrade": pr(packages, { deps: deps("^8.3.7", "^8.3.1") }),
    "a package from elsewhere": pr(packages, { deps: deps("^8.3.7", "^8.3.8", { resolved: "https://evil.example/vite.tgz" }) }),
    "the same version, other contents": pr(packages, { deps: deps("^8.3.7", "^8.3.7", { integrity: "x" }) }),
    "a new script": pr(packages, {
      deps: { ...deps("^8.3.7", "^8.3.8"), after: { pkg: { scripts: { postinstall: "x" } }, lock: lock("8.3.8") } },
    }),
    "unread package files": pr(packages),
  };
  for (const [name, p] of Object.entries(cases)) {
    const { category, reasons } = classify(p);
    expect(category, name).toBeNull();
    expect(reasons, name).not.toEqual([]);
  }
});

test("Zach turning automerge on counts until the next push", () => {
  const yes = { enabledBy: "zach", enabledAt: "2026-12-26T21:17:00Z", pushedAt: "2026-12-26T21:16:50Z", owner: "zach" };
  expect(approvedByZach(yes)).toBe(true);
  expect(approvedByZach({ ...yes, pushedAt: "2026-12-26T21:18:00Z" })).toBe(false);
  expect(approvedByZach({ ...yes, enabledBy: "github-actions[bot]" })).toBe(false);
  expect(approvedByZach({ ...yes, enabledBy: undefined })).toBe(false);
  expect(approvedByZach({ ...yes, enabledAt: undefined })).toBe(false);
  expect(approvedByZach({ ...yes, pushedAt: undefined })).toBe(false);
});

test("only categories turned on, and only when main waits for every check", () => {
  expect(turnedOn(undefined)).toEqual([]);
  expect(turnedOn("tests, docs,everything")).toEqual(["tests", "docs"]);
  const rule = (...names) => [
    { type: "required_status_checks", parameters: { required_status_checks: names.map((context) => ({ context })) } },
  ];
  expect(mainIsProtected([])).toBe(false);
  expect(mainIsProtected(rule("test", "e2e"))).toBe(false);
  expect(mainIsProtected(rule("test", "e2e", "proof"))).toBe(true);
});

/** Package files with these packages installed: name to version, or to its lockfile entry. */
const installed = (packages, { dependencies = { react: "^19.3.1" }, devDependencies = { wrangler: "^4.159.0" } } = {}) => ({
  pkg: { dependencies, devDependencies },
  lock: {
    packages: Object.fromEntries(
      Object.entries(packages).map(([name, p]) => {
        const entry = typeof p === "string" ? { version: p } : p;
        return [`node_modules/${name}`, { integrity: entry.version, resolved: `https://registry.npmjs.org/${name}`, ...entry }];
      }),
    ),
  },
});
const react = { version: "19.3.1", dependencies: { scheduler: "^0.28.0" } };
const start = { react, scheduler: "0.28.0", wrangler: "4.163.0", undici: "7.30.1", miniflare: "5.1.0-beta", blake3: "2.1.5" };

test("development tools can have minor updates, and what they depend on follows", () => {
  const { blake3: _, ...rest } = start;
  const after = { ...rest, wrangler: "4.177.0", undici: "8.13.1", miniflare: "5.2.0", chalk: "5.3.0" };
  expect(depsProblem(installed(start), installed(after))).toBeNull();
});

test("package updates that need Zach", () => {
  /** @type {Record<string, [any, RegExp]>} */
  const cases = {
    "a minor update to what the site ships": [{ react: { ...react, version: "19.4.0" } }, /react by more than a patch/],
    "and to what that depends on": [{ scheduler: "0.29.0" }, /scheduler by more than a patch/],
    "a new package in what the site ships": [
      { react: { ...react, version: "19.3.2", dependencies: { ...react.dependencies, extra: "1" } }, extra: "1.0.0" },
      /adds or removes extra/,
    ],
    "a tool's major update": [{ wrangler: "5.0.0" }, /wrangler by more than a minor/],
    "an older version": [{ undici: "7.30.0" }, /older/],
    "a beta": [{ undici: "8.0.0-beta.1" }, /unfinished/],
    "a new install script": [{ chalk: { version: "5.3.0", hasInstallScript: true } }, /run a script/],
    "a new package from elsewhere": [{ chalk: { version: "5.3.0", resolved: "https://evil.example/chalk.tgz" } }, /outside npm/],
    "a new package from nowhere": [{ chalk: { version: "5.3.0", resolved: undefined } }, /outside npm/],
  };
  for (const [name, [change, why]] of Object.entries(cases)) {
    expect(depsProblem(installed(start), installed({ ...start, ...change })), name).toMatch(why);
  }
});

test("every package the site is built with counts as shipped", () => {
  const root = new URL("../../", import.meta.url);
  const { dependencies } = JSON.parse(readFileSync(new URL("package.json", root), "utf8"));
  const used = new Set();
  for (const dir of ["src", "worker"]) {
    for (const path of /** @type {string[]} */ (readdirSync(new URL(dir, root), { recursive: true }))) {
      if (!/\.tsx?$/.test(path) || /\.test\.tsx?$|(^|\/)test\//.test(path)) continue;
      const code = readFileSync(new URL(`${dir}/${path}`, root), "utf8");
      for (const [, name] of code.matchAll(
        /^(?:import (?!type\b)|\} from |export .* from ).*?"((?:@[\w.-]+\/)?[a-z][\w.-]*)(?:\/[^"]*)?";$/gm,
      ))
        used.add(name);
    }
  }
  expect(used).toContain("react");
  expect([...used].filter((name) => !dependencies[name] && !BUNDLED.includes(name))).toEqual([]);
});
