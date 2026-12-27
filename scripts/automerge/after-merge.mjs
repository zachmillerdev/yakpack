// Waits for a pull request to automerge, then does what GitHub leaves out, since its own bot made the merge: starts the
// smoke test on what it deploys (GitHub doesn't start workflows by itself for what the bot does), and closes the issues it
// fixes (GitHub links them from "Closes #12", but leaves them open).
import { gh, repo, api, wait } from "./github.mjs";

const LINKED = `query($owner: String!, $name: String!, $number: Int!) {
  repository(owner: $owner, name: $name) {
    pullRequest(number: $number) {
      closingIssuesReferences(first: 10) { nodes { number state repository { nameWithOwner } } }
    }
  }
}`;

/** Close the open issues a merged pull request says it fixes. Only this repository's. */
export function closeFixedIssues(number) {
  const [owner, name] = repo.split("/");
  const answer = gh("api", "graphql", "-f", `query=${LINKED}`, "-f", `owner=${owner}`, "-f", `name=${name}`, "-F", `number=${number}`);
  const issues = JSON.parse(answer).data.repository.pullRequest.closingIssuesReferences.nodes;
  for (const issue of issues) {
    if (issue.state !== "OPEN" || issue.repository.nameWithOwner !== repo) continue;
    gh("issue", "close", String(issue.number), "--repo", repo, "--reason", "completed", "--comment", `Fixed in #${number}.`);
    console.log(`Closed #${issue.number}.`);
  }
}

/** Until the pull request has merged (then smoke tests it and closes its issues), closed, changed, or 45 minutes have gone. */
export async function smokeOnceMerged(number, sha) {
  for (let i = 0; i < 180; i++) {
    const pr = api(`pulls/${number}`);
    if (pr.merged) {
      gh("workflow", "run", "smoke.yml", "--repo", repo, "--ref", "main", "-f", `commit=${pr.merge_commit_sha}`);
      console.log(`Merged: smoke testing ${pr.merge_commit_sha}.`);
      return closeFixedIssues(number);
    }
    if (pr.state !== "open" || pr.head.sha !== sha) return console.log("Closed, or changed since: nothing to test.");
    await wait(15);
  }
  console.log("Still not merged: the daily smoke test will cover it.");
}
