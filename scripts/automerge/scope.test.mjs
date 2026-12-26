import { expect, test } from "vitest";
import { classify, mainIsProtected, turnedOn } from "./scope.mjs";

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
    "a minor update": pr(packages, { deps: deps("^8.3.7", "^8.4.0") }),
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
