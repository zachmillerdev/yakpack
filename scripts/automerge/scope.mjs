// Which pull requests may merge without Zach. Only what's listed here can; everything else waits for him.
// Run by .github/workflows/automerge.yml, always from main's copy, so a pull request can't change its own verdict.

/** What can automerge, each turned on by name in the repository variable AUTOMERGE ("tests,docs"). */
export const CATEGORIES = ["tests", "docs", "slice-data", "deps", "fix", "revert"];

/** Most lines (added + removed) an automerged change can have, outside its tests. */
export const MAX_LINES = { "slice-data": 300, fix: 150 };

const isTest = (path) => /^(src|worker)\/.*\.test\.ts$/.test(path) || /^e2e\/[^/]+\.spec\.ts$/.test(path);
const isDoc = (path) => path === "README.md";
const SLICE_DATA = ["categories.ts", "categories.expectations.ts", "retired.ts"].map((f) => `src/games/slice/${f}`);
const DEPS = ["package.json", "package-lock.json"];

/** Files that always need Zach, and why. The first match is the reason given. */
const NEEDS_ZACH = [
  [/^migrations\//, "changes the database"],
  [/^wrangler\.toml$|^public\/_headers$/, "changes how the site is served"],
  [/^(\.github|scripts\/automerge)\/|^scripts\/smoke\.mjs$/, "changes the checks themselves"],
  [/^(CLAUDE\.md$|\.claude\/)/, "changes Claude's instructions"],
  [
    /^worker\/(auth|session|db|env|index)\.ts$|^src\/lib\/session\.ts$|^src\/pages\/(AccountButton|Privacy)\.tsx$/,
    "touches sign-in, accounts or routing",
  ],
  [/^worker\/her-name-featured\.ts$/, "touches paid Claude calls"],
  [/\/(settings|dailySettings|scoring|schedule|protocol)\.ts$|^worker\/daily\.ts$/, "touches game rules"],
  [/^(src\/lib|worker)\/errors\.ts$/, "changes what's collected from players"],
  [/\.css$/, "changes the design"],
];

/** Code a bug fix can change (game data has its own category, or needs Zach). */
const isFixable = (path) =>
  /^(src|worker)\/.*\.tsx?$/.test(path) &&
  !SLICE_DATA.includes(path) &&
  !/\/(data|test|puzzles)\//.test(path) &&
  !/\/(questions|categories|lists|animals|countries|languages|presidents|releases|themes)\.ts$/.test(path);

const changedLines = (patch, sign) =>
  (patch ?? "")
    .split("\n")
    .filter((l) => l.startsWith(sign))
    .map((l) => l.slice(1));

/** "1.2.3", "^1.2.3" or "~1.2.3" to its parts. Null for anything else (tags, git addresses, prereleases). */
const version = (v) => /^([\^~]?)(\d+)\.(\d+)\.(\d+)$/.exec(v ?? "")?.slice(1) ?? null;

/** The same version, or only its last number going up. */
function patchUpdate(from, to) {
  if (from === to) return true;
  const [a, b] = [version(from), version(to)];
  return !!a && !!b && a[0] === b[0] && a[1] === b[1] && a[2] === b[2] && Number(b[3]) > Number(a[3]);
}

/** Why these package files need Zach, or null if they only have patch updates. */
export function depsProblem(before, after) {
  const { dependencies: d1 = {}, devDependencies: v1 = {}, ...rest1 } = before.pkg;
  const { dependencies: d2 = {}, devDependencies: v2 = {}, ...rest2 } = after.pkg;
  if (JSON.stringify(rest1) !== JSON.stringify(rest2)) return "changes package.json beyond versions";
  for (const [a, b] of [
    [d1, d2],
    [v1, v2],
  ]) {
    for (const name of new Set([...Object.keys(a), ...Object.keys(b)])) {
      if (!a[name] || !b[name]) return `adds or removes ${name}`;
      if (!patchUpdate(a[name], b[name])) return `updates ${name} by more than a patch`;
    }
  }
  // The lockfile too: what the packages themselves depend on.
  const [l1, l2] = [before.lock.packages ?? {}, after.lock.packages ?? {}];
  for (const path of new Set([...Object.keys(l1), ...Object.keys(l2)])) {
    if (path === "") continue;
    const name = path.replace(/^.*node_modules\//, "");
    if (!l1[path] || !l2[path]) return `adds or removes ${name}`;
    if (l1[path].version === l2[path].version && l1[path].integrity !== l2[path].integrity) return `changes ${name} without a new version`;
    if (!patchUpdate(l1[path].version, l2[path].version)) return `updates ${name} by more than a patch`;
    if (l2[path].resolved && !l2[path].resolved.startsWith("https://registry.npmjs.org/")) return `gets ${name} from outside npm`;
  }
  return null;
}

/**
 * A pull request's category, and why it needs Zach if it does.
 * @param {{title: string, body?: string | null, branch: string,
 *   files: {filename: string, status: string, additions: number, deletions: number, previous_filename?: string, patch?: string}[],
 *   deps?: {before: {pkg: any, lock: any}, after: {pkg: any, lock: any}}}} pr
 * @returns {{category: string | null, reasons: string[]}} It may automerge only with a category and no reasons.
 */
export function classify({ title, body, branch, files, deps }) {
  const no = (...reasons) => ({ category: null, reasons });
  if (!branch.startsWith("claude/")) return no("isn't on a claude/ branch");
  if (!files.length) return no("changes no files");

  const reasons = new Set();
  for (const f of files) {
    for (const path of [f.filename, f.previous_filename].filter(Boolean)) {
      const why = NEEDS_ZACH.find(([pattern]) => pattern.test(path))?.[1];
      if (why) reasons.add(`${why} (${path})`);
    }
    if (f.status === "removed" || f.status === "renamed") reasons.add(`removes or renames ${f.filename}`);
    if (isTest(f.filename)) {
      if (f.deletions > f.additions) reasons.add(`removes tests (${f.filename})`);
      if (!f.patch) reasons.add(`too big to read (${f.filename})`);
      if (changedLines(f.patch, "+").some((l) => /\.(skip|fixme|todo|only|fails?)\b/.test(l))) reasons.add(`skips tests (${f.filename})`);
    }
  }
  if (reasons.size) return no(...reasons);

  const main = files.filter((f) => !isTest(f.filename) && !isDoc(f.filename));
  const lines = main.reduce((n, f) => n + f.additions + f.deletions, 0);
  const only = (paths) => main.every((f) => paths.includes(f.filename));

  if (!main.length) return { category: files.some((f) => isTest(f.filename)) ? "tests" : "docs", reasons: [] };

  if (only(DEPS)) {
    const problem = deps ? depsProblem(deps.before, deps.after) : "has package files that couldn't be read";
    return problem ? no(problem) : { category: "deps", reasons: [] };
  }

  if (only(SLICE_DATA)) {
    const edits = main.flatMap((f) =>
      f.filename.endsWith("/retired.ts") ? [] : [...changedLines(f.patch, "+"), ...changedLines(f.patch, "-")],
    );
    if (!title.startsWith("fix(slice): ")) reasons.add('isn\'t titled "fix(slice): …"');
    if (main.some((f) => !f.patch)) reasons.add("too big to read");
    if (edits.some((l) => /^\s*topic: /.test(l))) reasons.add("adds or removes a category");
    if (edits.some((l) => /^\s*(export|import|function|const|let|return|if|for)\b/.test(l))) reasons.add("changes code, not only data");
    if (!/https?:\/\/\S+/.test(body ?? "")) reasons.add("has no source link in its description");
    if (lines > MAX_LINES["slice-data"]) reasons.add(`changes ${lines} lines`);
    return reasons.size ? no(...reasons) : { category: "slice-data", reasons: [] };
  }

  const other = main.find((f) => !isFixable(f.filename));
  if (other) return no(`changes ${other.filename}, which isn't on the automerge list`);
  if (!/^fix(\([\w-]+\))?: /.test(title)) return no("isn't a fix");
  if (!files.some((f) => isTest(f.filename))) return no("has no test for the fix");
  if (lines > MAX_LINES.fix) return no(`changes ${lines} lines`);
  return { category: "fix", reasons: [] };
}

/** Whether GitHub makes main wait for these checks. Without that, "automerge" would merge at once. */
export const REQUIRED_CHECKS = ["test", "e2e", "proof"];
export function mainIsProtected(rules) {
  const required = rules
    .filter((r) => r.type === "required_status_checks")
    .flatMap((r) => r.parameters.required_status_checks.map((c) => c.context));
  return REQUIRED_CHECKS.every((c) => required.includes(c));
}

/** The categories turned on, from the AUTOMERGE variable. */
export const turnedOn = (setting) =>
  (setting ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter((s) => CATEGORIES.includes(s));
