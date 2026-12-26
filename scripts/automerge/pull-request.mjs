// Sorts a pull request from a claude/ branch: automerge, or wait for Zach (scope.mjs). Says which in a label and a
// comment, and turns GitHub's automerge on if its category is turned on. GitHub then merges once the checks pass.
import { classify, mainIsProtected, turnedOn } from "./scope.mjs";
import { smokeOnceMerged } from "./after-merge.mjs";
import { api, apiAll, branchRules, event, gh, repo } from "./github.mjs";

const [open] = apiAll(`pulls?state=open&base=main&head=${repo.split("/")[0]}:${event().workflow_run.head_branch}`);
if (!open) {
  console.log("No open pull request to main from this branch.");
  process.exit(0);
}
const number = String(open.number);
const pr = api(`pulls/${number}`);
const files = apiAll(`pulls/${number}/files?per_page=100`);

const fileAt = (path, ref) =>
  JSON.parse(gh("api", "-H", "Accept: application/vnd.github.raw+json", `repos/${repo}/contents/${path}?ref=${ref}`));
const packages = (ref) => ({ pkg: fileAt("package.json", ref), lock: fileAt("package-lock.json", ref) });
const base = () => api(`compare/${pr.base.sha}...${pr.head.sha}`).merge_base_commit.sha;
const deps = files.some((f) => f.filename.startsWith("package")) ? { before: packages(base()), after: packages(pr.head.sha) } : undefined;

const { category, reasons } = classify({ title: pr.title, body: pr.body, branch: pr.head.ref, files, deps });
if (pr.head.repo?.full_name !== repo) reasons.push("comes from another repository");
if (files.length !== pr.changed_files) reasons.push("has too many files to check");

const safe = category !== null && reasons.length === 0;
const on = safe && turnedOn(process.env.AUTOMERGE).includes(category);
const guarded = on && mainIsProtected(branchRules());

const [label, other] = safe ? ["automerge", "needs-zach"] : ["needs-zach", "automerge"];
gh("label", "create", "automerge", "--repo", repo, "--color", "2da44e", "--force");
gh("label", "create", "needs-zach", "--repo", repo, "--color", "d4a72c", "--force");
gh("pr", "edit", number, "--repo", repo, "--add-label", label);
if (pr.labels.some((l) => l.name === other)) gh("pr", "edit", number, "--repo", repo, "--remove-label", other);

let comment;
if (!safe) comment = `Needs Zach: ${reasons.join("; ")}.`;
else if (!on) comment = `Safe to automerge (${category}), but "${category}" isn't turned on, so it waits for Zach.`;
else if (!guarded) comment = `Safe to automerge (${category}), but main doesn't require the checks, so it waits for Zach.`;
else comment = `Automerges once the checks pass (${category}).`;

// Off first, so a push that's no longer safe can't merge on an earlier verdict.
if (pr.auto_merge && !guarded) gh("pr", "merge", number, "--repo", repo, "--disable-auto");
if (guarded && !pr.draft && !pr.auto_merge) {
  gh("pr", "merge", number, "--repo", repo, "--auto", "--squash", "--match-head-commit", pr.head.sha);
}
gh("pr", "comment", number, "--repo", repo, "--edit-last", "--create-if-none", "--body", comment);
console.log(comment);

if (guarded && !pr.draft) await smokeOnceMerged(number, pr.head.sha);
