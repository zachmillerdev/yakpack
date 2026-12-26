// Waits for a pull request to automerge, then starts the smoke test on what it deploys. GitHub's bot made the merge, and
// GitHub doesn't start workflows by itself for what the bot does.
import { gh, repo, api, wait } from "./github.mjs";

/** Until the pull request has merged (then smoke tests it), closed, changed, or 45 minutes have gone. */
export async function smokeOnceMerged(number, sha) {
  for (let i = 0; i < 180; i++) {
    const pr = api(`pulls/${number}`);
    if (pr.merged) {
      gh("workflow", "run", "smoke.yml", "--repo", repo, "--ref", "main", "-f", `commit=${pr.merge_commit_sha}`);
      return console.log(`Merged: smoke testing ${pr.merge_commit_sha}.`);
    }
    if (pr.state !== "open" || pr.head.sha !== sha) return console.log("Closed, or changed since: nothing to test.");
    await wait(15);
  }
  console.log("Still not merged: the daily smoke test will cover it.");
}
