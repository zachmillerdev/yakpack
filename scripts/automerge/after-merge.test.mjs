import { beforeEach, expect, test, vi } from "vitest";

const github = vi.hoisted(() => ({ repo: "zachmillerdev/yakpack", gh: vi.fn(), api: vi.fn(), wait: vi.fn() }));
vi.mock("./github.mjs", () => github);
const { smokeOnceMerged } = await import("./after-merge.mjs");

const issue = (number, state = "OPEN", nameWithOwner = github.repo) => ({ number, state, repository: { nameWithOwner } });
const linked = (...nodes) =>
  github.gh.mockImplementation((command) =>
    command === "api" ? JSON.stringify({ data: { repository: { pullRequest: { closingIssuesReferences: { nodes } } } } }) : "",
  );
/** What was done with GitHub, beyond reading: "issue close 46". */
const done = () => github.gh.mock.calls.filter(([command]) => command !== "api").map((args) => args.slice(0, 3).join(" "));

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, "log").mockImplementation(() => {});
});

test("once merged, starts the smoke test and closes the issues it fixes", async () => {
  linked(issue(46), issue(47, "CLOSED"), issue(3, "OPEN", "someone/else"));
  github.api
    .mockReturnValueOnce({ state: "open", merged: false, head: { sha: "a" } })
    .mockReturnValue({ merged: true, merge_commit_sha: "b" });
  await smokeOnceMerged("49", "a");
  expect(done()).toEqual(["workflow run smoke.yml", "issue close 46"]);
});

test("does nothing if it was closed or changed instead", async () => {
  linked(issue(46));
  github.api.mockReturnValue({ state: "open", merged: false, head: { sha: "new" } });
  await smokeOnceMerged("49", "a");
  expect(done()).toEqual([]);
});
