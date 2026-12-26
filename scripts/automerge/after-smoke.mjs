// The live site failed its smoke test, or a build failed (.github/workflows/smoke.yml): opens an issue, and if a deploy
// just broke the site, a pull request that reverts it. That automerges if "revert" is turned on.
import { mainIsProtected, turnedOn } from "./scope.mjs";
import { smokeOnceMerged } from "./after-merge.mjs";
import { api, apiAll, branchRules, buildOf, event, gh, repo, run } from "./github.mjs";

// The commit whose deploy was tested: Cloudflare's own report started the test, or an automerge did (after-merge.mjs).
// None for the daily test.
const { check_run, inputs } = event();
const sha = check_run?.head_sha ?? inputs?.commit;
const build = check_run ?? (sha && buildOf(sha));
const log = `${process.env.GITHUB_SERVER_URL}/${repo}/actions/runs/${process.env.GITHUB_RUN_ID}`;

/** Tell Zach: a new issue, or a comment on the one that's open. */
function tell(title, body) {
  gh("label", "create", "site-down", "--repo", repo, "--color", "cf222e", "--force");
  const open = JSON.parse(gh("issue", "list", "--repo", repo, "--label", "site-down", "--state", "open", "--json", "number"))[0];
  if (open) gh("issue", "comment", String(open.number), "--repo", repo, "--body", `${title}. ${body}`);
  else gh("issue", "create", "--repo", repo, "--label", "site-down", "--title", title, "--body", body);
}

/** Why this deploy can't be reverted without Zach, or null. */
function whyNot(title, files) {
  if (api("commits/main").sha !== sha) return "main has moved on since";
  if (/^revert\b/i.test(title)) return "it's already a revert";
  if (apiAll(`pulls?state=open&head=${repo.split("/")[0]}:revert/${sha.slice(0, 7)}`).length)
    return "a pull request to revert it is already open";
  if (files.some((f) => /^(migrations\/|wrangler\.toml$|\.github\/)/.test(f.filename)))
    return "it changed the database, the site's setup or the checks";
  return null;
}

const siteFailed = process.env.SITE === "failure";
if (sha && build?.conclusion !== "success") {
  const where = build?.details_url ?? "it never finished";
  tell("A Cloudflare build failed", `The site is still on the last working version. Build: ${where}. ${log}`);
} else if (!siteFailed) tell("The smoke test couldn't run", `The site may be fine. ${log}`);
else if (!sha) tell("The live site failed its daily smoke test", log);
else {
  const commit = api(`commits/${sha}`);
  const title = commit.commit.message.split("\n")[0];
  const short = sha.slice(0, 7);
  const reason = whyNot(title, commit.files);
  if (reason) tell("The live site failed its smoke test after a deploy", `Not reverting ${short}: ${reason}. ${log}`);
  else {
    const branch = `revert/${short}`;
    run("git", "config", "user.name", "github-actions[bot]");
    run("git", "config", "user.email", "41898282+github-actions[bot]@users.noreply.github.com");
    run("git", "checkout", "-B", branch, sha);
    run("git", "revert", "--no-edit", sha);
    run("git", "push", "--force", "origin", branch);
    const url = gh(
      "pr",
      "create",
      "--repo",
      repo,
      "--base",
      "main",
      "--head",
      branch,
      "--title",
      `revert: ${title}`,
      "--body",
      `The live site failed its smoke test after ${sha}. ${log}`,
    );
    // GitHub doesn't start workflows for what a workflow does itself, except when asked to by name.
    for (const file of ["test.yml", "proof.yml"]) gh("workflow", "run", file, "--repo", repo, "--ref", branch);
    const auto = turnedOn(process.env.AUTOMERGE).includes("revert") && mainIsProtected(branchRules());
    if (auto) gh("pr", "merge", url, "--auto", "--squash");
    tell(
      "The live site failed its smoke test after a deploy",
      `${auto ? "Reverting it once the checks pass" : "Merge this to revert it"}: ${url}. ${log}`,
    );
    // The revert's deploy has to be tested too.
    if (auto) await smokeOnceMerged(url.split("/").pop(), run("git", "rev-parse", "HEAD"));
  }
}
