// Which pull requests may merge without Zach. Only what's listed here can; everything else waits for him.
// Run by .github/workflows/automerge.yml, always from main's copy, so a pull request can't change its own verdict.

/** What can automerge, each turned on by name in the repository variable AUTOMERGE ("tests,docs"). */
export const CATEGORIES = ["tests", "docs", "slice-data", "deps", "fix", "revert"];

/** Most lines (added + removed) an automerged change can have, outside its tests. */
export const MAX_LINES = { "slice-data": 300, fix: 400 };

/** Most lines a correction to a game's words or facts can have without a test. */
export const MAX_UNTESTED = 10;

const isTest = (path) => /^(src|worker)\/.*\.test\.ts$/.test(path) || /^e2e\/[^/]+\.spec\.ts$/.test(path);
/** What the tests share. A fix can change it, but it isn't a test. */
export const isTestHelper = (path) => /^e2e\/(helpers|layout)\.ts$|^worker\/test\/[^/]+\.ts$/.test(path);
const isDoc = (path) => path === "README.md" || /^docs\/[^/]+\.md$|^\.claude\/playtests\/[^/]+\.md$/.test(path);
const SLICE_DATA = ["categories.ts", "categories.expectations.ts", "retired.ts"].map((f) => `src/games/slice/${f}`);
const DEPS = ["package.json", "package-lock.json"];

/**
 * Files that always need Zach, and why. The first match is the reason given.
 * @type {[RegExp, string][]}
 */
const NEEDS_ZACH = [
  [/^migrations\//, "changes the database"],
  [/^wrangler\.toml$|^public\/_headers$/, "changes how the site is served"],
  [/^(\.github|scripts\/automerge)\/|^scripts\/smoke\.mjs$/, "changes the checks themselves"],
  [/^(CLAUDE\.md$|\.claude\/(?!playtests\/[^/]+\.md$))/, "changes Claude's instructions"],
  [
    /^worker\/(auth|session|db|env|http)\.ts$|^src\/lib\/session\.ts$|^src\/pages\/(AccountButton|Privacy)\.tsx$/,
    "touches sign-in, accounts or security",
  ],
  [/^worker\/(grade|her-name-featured)\.ts$/, "touches paid Claude calls"],
  [/\/(settings|dailySettings|scoring|schedule)\.ts$|^worker\/daily\.ts$/, "touches game rules"],
];

/** The most paid runs or grades in a day (worker/errors.ts, worker/grade.ts). */
const SPENDING = /\bMAX_\w+_A_DAY\b/;

/** Built from Wikidata and the like by a script, from the lists beside it. Too long to read here. */
const BUILT_DATA = /^src\/games\/(wildcard|her-name)\/data\/(animals|categories|women|featured)\.json$/;

/**
 * Game content a bug fix can correct, with a source: Ballpark's questions and lists, Wildcard's animals and Her name's
 * women, with the scripts that build them. Not Dibs' grids (saved games point at them by place), who counts as a woman
 * (scripts/her-name/people.mjs), or Wildcard's paid ratings and how they make points (known.json, rate.mjs, fame.mjs).
 */
const isContent = (path) =>
  /^src\/games\/ballpark\/(questions|animals|languages)\.ts$/.test(path) ||
  /^src\/lib\/data\/(countries|presidents)\.ts$/.test(path) ||
  /^scripts\/wildcard\/(animals|trait-fixes|build|categories|queries)\.mjs$/.test(path) ||
  /^scripts\/her-name\/(queries|derived|build)\.mjs$/.test(path) ||
  path === "src/games/her-name/categories.ts" ||
  BUILT_DATA.test(path);

/** Categories with no facts to look up: a fix can reword one, not add or remove any. */
const isPartyCategories = (path) => /^src\/games\/(hivemind|betcha)\/categories\.ts$/.test(path);

const isStyle = (path) => /^src\/.*\.css$/.test(path);

/** Whether a description shows the change: a screenshot from before and one from after (scripts/pr-images.mjs). */
export const showsBeforeAndAfter = (body) =>
  ["before", "after"].every((when) =>
    new RegExp(`https://raw\\.githubusercontent\\.com/zachmillerdev/yakpack/[0-9a-f]{40}/[\\w.-]*\\b${when}\\b`).test(body ?? ""),
  );

/** A link that isn't one of the screenshots, or GitHub's or Claude's own. */
const hasSource = (body) =>
  [...(body ?? "").matchAll(/https?:\/\/([\w.-]+)/g)].some(
    ([, host]) => !/(^|\.)(github\.com|githubusercontent\.com|claude\.(ai|com))$/.test(host),
  );

/** The ids of the questions or categories on these lines, in order: `id: "bird"`, or Wildcard's `["bird", "Bird", …]`. */
const idsOn = (lines) =>
  lines
    .flatMap((l) =>
      [...l.matchAll(/\bid: "([^"]+)"|^\s*\["([a-z][a-z0-9-]*)"|^\s*"([a-z][a-z0-9-]*)",$/g)].map((m) => m[1] ?? m[2] ?? m[3]),
    )
    .sort()
    .join();

/** Code a bug fix can change. Other game data needs Zach. */
const isFixable = (path) =>
  isContent(path) ||
  isPartyCategories(path) ||
  isStyle(path) ||
  isTestHelper(path) ||
  (/^(src|worker)\/.*\.tsx?$/.test(path) &&
    !SLICE_DATA.includes(path) &&
    !/\/(data|test|puzzles)\//.test(path) &&
    !/\/(questions|categories|lists|animals|countries|languages|presidents|releases|themes)\.ts$/.test(path));

/** How many categories written as a line of plain text (Hivemind's) are on these lines. */
const textsOn = (lines) => lines.filter((l) => /^\s*"[^"]+",$/.test(l)).length;

const changedLines = (patch, sign) =>
  (patch ?? "")
    .split("\n")
    .filter((l) => l.startsWith(sign))
    .map((l) => l.slice(1));

const isCode = (line) => /^\s*(export|import|function|const|let|return|if|for)\b/.test(line);

/** Whether a fix only corrects a few lines of a game's words or facts, which a test wouldn't say more about. */
const isSmallCorrection = (main, lines) =>
  lines <= MAX_UNTESTED &&
  main.every((f) => {
    const edits = [...changedLines(f.patch, "+"), ...changedLines(f.patch, "-")];
    return (
      f.filename.startsWith("src/") &&
      (isContent(f.filename) || isPartyCategories(f.filename)) &&
      !BUILT_DATA.test(f.filename) &&
      !!f.patch &&
      !edits.some(isCode)
    );
  });

/** "1.2.3", "^1.2.3" or "~1.2.3" to its parts. Null for anything else (tags, git addresses, prereleases). */
const version = (v) => /^([\^~]?)(\d+)\.(\d+)\.(\d+)$/.exec(v ?? "")?.slice(1) ?? null;

/** The same version, or only its last number going up. */
function patchUpdate(from, to) {
  if (from === to) return true;
  const [a, b] = [version(from), version(to)];
  return !!a && !!b && a[0] === b[0] && a[1] === b[1] && a[2] === b[2] && Number(b[3]) > Number(a[3]);
}

/** A patch or minor update. Below 1.0 a minor update can break things, so only a patch counts. */
function minorUpdate(from, to) {
  if (patchUpdate(from, to)) return true;
  const [a, b] = [version(from), version(to)];
  return !!a && !!b && a[0] === b[0] && a[1] === b[1] && a[1] !== "0" && Number(b[2]) > Number(a[2]);
}

/** Any later release, to a finished version (not a beta). */
function laterVersion(from, to) {
  if (from === to) return true;
  const [a, b] = [version(from?.replace(/-.*$/, "")), version(to)];
  if (!a || !b) return false;
  const i = [1, 2, 3].find((n) => a[n] !== b[n]);
  return i ? Number(b[i]) > Number(a[i]) : true;
}

/** Listed as development packages, but the Worker is built with them. */
export const BUNDLED = ["@anthropic-ai/sdk"];

/** The names of the packages that end up on the live site: those, and everything they depend on. */
function shipped({ pkg, lock }) {
  const packages = Object.entries(lock.packages ?? {});
  const names = new Set([...Object.keys(pkg.dependencies ?? {}), ...BUNDLED]);
  for (const name of names) {
    for (const [path, p] of packages) {
      if (path !== `node_modules/${name}` && !path.endsWith(`/node_modules/${name}`)) continue;
      for (const d of Object.keys({ ...p.dependencies, ...p.optionalDependencies })) names.add(d);
    }
  }
  return names;
}

/**
 * Why these package files need Zach, or null. What the site ships can only have patch updates. Development tools can
 * have minor ones, and what they depend on can follow them.
 */
export function depsProblem(before, after) {
  const { dependencies: d1 = {}, devDependencies: v1 = {}, ...rest1 } = before.pkg;
  const { dependencies: d2 = {}, devDependencies: v2 = {}, ...rest2 } = after.pkg;
  if (JSON.stringify(rest1) !== JSON.stringify(rest2)) return "changes package.json beyond versions";
  const ships = new Set([...shipped(before), ...shipped(after)]);
  const [l1, l2] = [before.lock.packages ?? {}, after.lock.packages ?? {}];

  for (const [a, b] of [
    [d1, d2],
    [v1, v2],
  ]) {
    for (const name of new Set([...Object.keys(a), ...Object.keys(b)])) {
      if (!a[name] || !b[name]) return `adds or removes ${name}`;
      // The range, and the version it really gets.
      const path = `node_modules/${name}`;
      const steps = [
        [a[name], b[name]],
        [l1[path]?.version, l2[path]?.version],
      ];
      const [ok, most] = ships.has(name) ? [patchUpdate, "patch"] : [minorUpdate, "minor update"];
      if (!steps.every(([from, to]) => ok(from, to))) return `updates ${name} by more than a ${most}`;
    }
  }

  // The lockfile too: what the packages themselves depend on.
  for (const path of new Set([...Object.keys(l1), ...Object.keys(l2)])) {
    if (path === "") continue;
    const name = path.replace(/^.*node_modules\//, "");
    const [from, to] = [l1[path], l2[path]];
    if (ships.has(name)) {
      if (!from || !to) return `adds or removes ${name}, which the site ships`;
      if (!patchUpdate(from.version, to.version)) return `updates ${name} by more than a patch`;
    }
    if (!to) continue;
    if (from && !laterVersion(from.version, to.version)) return `moves ${name} to an older or unfinished version`;
    if (from?.version === to.version && from.integrity !== to.integrity) return `changes ${name} without a new version`;
    if (to.hasInstallScript && !from?.hasInstallScript) return `lets ${name} run a script when it's installed`;
    if ((!from || to.resolved) && !to.resolved?.startsWith("https://registry.npmjs.org/")) return `gets ${name} from outside npm`;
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
    for (const path of [f.filename, f.previous_filename].filter((p) => p != null)) {
      const why = NEEDS_ZACH.find(([pattern]) => pattern.test(path))?.[1];
      if (why) reasons.add(`${why} (${path})`);
    }
    if (f.status === "removed" || f.status === "renamed") reasons.add(`removes or renames ${f.filename}`);
    if (
      !isTest(f.filename) &&
      !isDoc(f.filename) &&
      [...changedLines(f.patch, "+"), ...changedLines(f.patch, "-")].some((l) => SPENDING.test(l))
    )
      reasons.add(`changes a limit on spending (${f.filename})`);
    if (isTest(f.filename) || isTestHelper(f.filename)) {
      if (f.deletions > f.additions) reasons.add(`removes tests (${f.filename})`);
      if (!f.patch) reasons.add(`too big to read (${f.filename})`);
      if (changedLines(f.patch, "+").some((l) => /\.(skip|fixme|todo|only|fails?)\b/.test(l))) reasons.add(`skips tests (${f.filename})`);
    }
  }
  if (reasons.size) return no(...reasons);

  const main = files.filter((f) => !isTest(f.filename) && !isDoc(f.filename));
  const lines = main.reduce((n, f) => n + f.additions + f.deletions, 0);
  const only = (paths) => main.every((f) => paths.includes(f.filename));

  if (main.every((f) => isTestHelper(f.filename)))
    return { category: files.some((f) => isTest(f.filename) || isTestHelper(f.filename)) ? "tests" : "docs", reasons: [] };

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
    if (edits.some(isCode)) reasons.add("changes code, not only data");
    if (!/https?:\/\/\S+/.test(body ?? "")) reasons.add("has no source link in its description");
    if (lines > MAX_LINES["slice-data"]) reasons.add(`changes ${lines} lines`);
    return reasons.size ? no(...reasons) : { category: "slice-data", reasons: [] };
  }

  const other = main.find((f) => !isFixable(f.filename));
  if (other) return no(`changes ${other.filename}, which isn't on the automerge list`);
  if (!/^fix(\([\w-]+\))?: /.test(title)) return no("isn't a fix");
  if (!files.some((f) => isTest(f.filename)) && !isSmallCorrection(main, lines)) return no("has no test for the fix");
  if (lines > MAX_LINES.fix) return no(`changes ${lines} lines`);

  if (main.some((f) => isStyle(f.filename)) && !showsBeforeAndAfter(body))
    reasons.add("changes how something looks, with no before and after screenshots in its description");
  const content = main.filter((f) => isContent(f.filename));
  if (content.length && !hasSource(body)) reasons.add("changes a game's content, with no source link in its description");
  for (const f of main.filter((f) => isPartyCategories(f.filename))) {
    const [added, removed] = [changedLines(f.patch, "+"), changedLines(f.patch, "-")];
    if (!f.patch) reasons.add(`too big to read (${f.filename})`);
    if (idsOn(added) !== idsOn(removed) || textsOn(added) !== textsOn(removed)) reasons.add(`adds or removes a category (${f.filename})`);
  }
  for (const f of content) {
    const built = BUILT_DATA.exec(f.filename);
    if (built) {
      if (!content.some((o) => o.filename.startsWith(`scripts/${built[1]}/`)))
        reasons.add(`changes ${f.filename} without the list it's built from`);
      continue;
    }
    if (!f.patch) reasons.add(`too big to read (${f.filename})`);
    const [added, removed] = [changedLines(f.patch, "+"), changedLines(f.patch, "-")];
    if (idsOn(added) !== idsOn(removed) || [...added, ...removed].some((l) => /\bretired: |\bRETIRED\b/.test(l)))
      reasons.add(`adds, removes or retires a question or category (${f.filename})`);
  }
  if (reasons.size) return no(...reasons);
  return { category: "fix", reasons: [] };
}

/**
 * Whether Zach turned automerge on himself, for the code that's there now: that's his yes, whatever the rules say. A push
 * since then takes it back. Times are as GitHub gives them.
 * @param {{enabledBy?: string, enabledAt?: string, pushedAt?: string, owner: string}} pr
 */
export const approvedByZach = ({ enabledBy, enabledAt, pushedAt, owner }) =>
  enabledBy === owner && !!enabledAt && !!pushedAt && Date.parse(enabledAt) >= Date.parse(pushedAt);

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
