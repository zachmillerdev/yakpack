import { beforeEach, expect, test, vi } from "vitest";

const github = vi.hoisted(() => ({ api: vi.fn(), buildOf: vi.fn(), wait: vi.fn() }));
vi.mock("./github.mjs", () => github);
const { buildResult } = await import("./build-done.mjs");

const done = (conclusion) => ({ status: "completed", conclusion });
/** Each commit's build, and the commits on main since "mine". */
const site = (builds, newer = []) => {
  github.buildOf.mockImplementation((sha) => builds[sha]);
  github.api.mockReturnValue({ commits: newer.map((sha) => ({ sha })) });
};

beforeEach(() => vi.resetAllMocks());

test("gives how the build went", async () => {
  for (const conclusion of ["success", "failure"]) {
    site({ mine: done(conclusion), newer: done("success") }, ["newer"]);
    expect(await buildResult("mine")).toBe(conclusion);
  }
});

test("a commit Cloudflare skipped for a newer one is replaced, not broken", async () => {
  site({ newest: { status: "in_progress" } }, ["skipped-too", "newest"]);
  expect(await buildResult("mine")).toBe("replaced");
});

test("waits for its own build, even with newer commits", async () => {
  site({ mine: { status: "queued" }, newer: { status: "queued" } }, ["newer"]);
  github.wait.mockImplementation(async () => site({ mine: done("success") }, ["newer"]));
  expect(await buildResult("mine")).toBe("success");
});

test("a build that never comes, with none after it, is a problem", async () => {
  site({}, ["newer"]);
  expect(await buildResult("mine")).toBe("not started");
});
