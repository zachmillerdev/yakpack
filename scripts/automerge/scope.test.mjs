import { readdirSync, readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { BUNDLED, classify, depsProblem, mainIsProtected, turnedOn } from "./scope.mjs";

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

test("what can automerge", () => {
  const cases = [
    ["tests", pr([unitTest, file("e2e/slice.spec.ts")])],
    ["docs", pr([file("README.md")])],
    ["fix", pr([file("src/games/slice/components/Room.tsx"), unitTest, file("README.md")])],
    ["fix", pr([file("worker/slice-room.ts"), file("e2e/slice.spec.ts")])],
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
    "a big fix": pr([file(code.filename, { additions: 400 }), unitTest]),
    "a migration": pr([file("migrations/0012_x.sql"), unitTest]),
    "sign-in": pr([file("worker/auth.ts"), unitTest]),
    "the site's setup": pr([file("wrangler.toml")]),
    "the checks": pr([file(".github/workflows/test.yml")]),
    "the automerge rules, with their tests": pr([file("scripts/automerge/scope.mjs"), file("scripts/automerge/scope.test.mjs")]),
    "Claude's instructions": pr([file("CLAUDE.md")]),
    "what players send": pr([file("worker/errors.ts"), unitTest]),
    "who sees the coming dailies": pr([file("worker/upcoming.ts"), unitTest]),
    "the design": pr([file("src/pages/YakPack.module.css"), unitTest]),
    "game rules": pr([file("src/games/ballpark/scoring.ts"), unitTest]),
    "other games' data": pr([file("src/games/her-name/data/women.json"), unitTest]),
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
    for (const path of readdirSync(new URL(dir, root), { recursive: true })) {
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
