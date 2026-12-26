// Sorts a pull request from a claude/ branch: automerge, or wait for Zach (scope.mjs). Says which in a label and a
// comment, and turns GitHub's automerge on if its category is turned on. GitHub then merges once the checks pass.
import { approvedByZach, classify, mainIsProtected, turnedOn } from "./scope.mjs";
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
const isProtected = mainIsProtected(branchRules());
const guarded = on && isProtected;

/** Whether Zach turned automerge on for this commit. If anything about it can't be read, no. */
function hasZachsYes() {
  if (!pr.auto_merge || !isProtected) return false;
  const events = apiAll(`issues/${number}/events?per_page=100`);
  const last = (...names) => events.findLast((e) => names.includes(e.event));
  const enabled = last("auto_merge_enabled", "auto_squash_enabled", "auto_rebase_enabled");
  // GitHub doesn't say when a commit was pushed: Proof starts with each push, so its first run on this one does.
  const runs = api(`actions/workflows/proof.yml/runs?event=pull_request&head_sha=${pr.head.sha}&per_page=100`).workflow_runs;
  const pushes = [
    ...runs
      .map((r) => r.created_at)
      .sort()
      .slice(0, 1),
    last("head_ref_force_pushed")?.created_at,
  ];
  return approvedByZach({
    enabledBy: enabled?.actor?.login,
    enabledAt: enabled?.created_at,
    pushedAt: runs.length ? pushes.filter(Boolean).sort().at(-1) : undefined,
    owner: repo.split("/")[0],
  });
}
const approved = !guarded && hasZachsYes();

const [label, other] = safe || approved ? ["automerge", "needs-zach"] : ["needs-zach", "automerge"];
gh("label", "create", "automerge", "--repo", repo, "--color", "2da44e", "--force");
gh("label", "create", "needs-zach", "--repo", repo, "--color", "d4a72c", "--force");
gh("pr", "edit", number, "--repo", repo, "--add-label", label);
if (pr.labels.some((l) => l.name === other)) gh("pr", "edit", number, "--repo", repo, "--remove-label", other);

let comment;
if (approved) comment = "Zach turned automerge on, so it merges once the checks pass. A new push turns it off again.";
else if (!safe) comment = `Needs Zach: ${reasons.join("; ")}.`;
else if (!on) comment = `Safe to automerge (${category}), but "${category}" isn't turned on, so it waits for Zach.`;
else if (!guarded) comment = `Safe to automerge (${category}), but main doesn't require the checks, so it waits for Zach.`;
else comment = `Automerges once the checks pass (${category}).`;

// Off first, so a push that's no longer safe can't merge on an earlier verdict.
if (pr.auto_merge && !guarded && !approved) gh("pr", "merge", number, "--repo", repo, "--disable-auto");
if (guarded && !pr.draft && !pr.auto_merge) {
  gh("pr", "merge", number, "--repo", repo, "--auto", "--squash", "--match-head-commit", pr.head.sha);
}
gh("pr", "comment", number, "--repo", repo, "--edit-last", "--create-if-none", "--body", comment);
console.log(comment);

if (guarded && !pr.draft) await smokeOnceMerged(number, pr.head.sha);
