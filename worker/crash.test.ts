// Starting Claude on a new kind of crash (errors.ts, claude-issue.ts): once each, a few a day, and nothing a visitor sent
// in the public issue. GitHub is a stand-in.
import { env } from "cloudflare:test";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { crashId } from "../src/lib/crash";
import { openClaudeIssue } from "./claude-issue";
import type { Env } from "./env";
import { MAX_CRASHES_A_DAY, reportError } from "./errors";

const github = vi.fn<typeof fetch>();
const live = { fetch: async () => Response.json({ id: "live1" }) } as unknown as Fetcher;
const site = (more: Partial<Env> = {}): Env => ({ ...env, ERROR_LIMITER: undefined, ASSETS: live, GITHUB_ISSUES_TOKEN: "test", ...more });

/** A page's crash, as the site gets it. What comes after the response is done too. */
async function crash(report: Record<string, string> = {}, more: Partial<Env> = {}): Promise<number> {
  const body = JSON.stringify({ message: "TypeError: x", stack: "at Room", path: "/slice", build: "live1", ...report });
  const headers = { origin: "https://yakpack.fun", "content-length": String(body.length) };
  const work: Promise<unknown>[] = [];
  const request = new Request("https://yakpack.fun/api/errors", { method: "POST", body, headers });
  const { status } = await reportError(request, site({ later: (w) => work.push(w), ...more }));
  await Promise.all(work);
  return status;
}
const issues = () =>
  github.mock.calls.map(([, init]) => JSON.parse(String(init!.body)) as { title: string; body: string; labels: string[] });

beforeEach(async () => {
  await env.DB.prepare("DELETE FROM grade_counts").run();
  github.mockReset().mockImplementation(async () => new Response("{}", { status: 201 }));
  vi.stubGlobal("fetch", github);
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it("opens one issue for each new kind of crash", async () => {
  expect(await crash({ message: "Error: 12 left" })).toBe(204);
  await crash({ message: "Error: 7 left", path: "/slice/daily/2026-12-27" });
  expect(issues()).toHaveLength(1);
  expect(github.mock.calls[0][0]).toBe("https://api.github.com/repos/zachmillerdev/yakpack/issues");
  expect(issues()[0]).toMatchObject({ title: `Crash ${await crashId("Error: 12 left", "slice")} in Slice`, labels: ["crash"] });

  await crash({ message: "Error: 7 left", path: "/dibs" });
  await crash({ message: "Error: 7 left", path: "/nowhere" });
  expect(issues().map((i) => i.title.replace(/[0-9a-f]{12}/, "#"))).toEqual([
    "Crash # in Slice",
    "Crash # in Dibs",
    "Crash # outside the games",
  ]);
});

it("opens one issue when a page's code won't load, whichever file it is", async () => {
  const message = (file: string) => `TypeError: Failed to fetch dynamically imported module: /assets/${file}`;
  await crash({ message: message("Ballpark-D0ksBrxj.js"), path: "/ballpark" });
  await crash({ message: message("Ballpark-gac-L2om.js"), path: "/ballpark" });
  await crash({ message: message("History-B_x9Qzkw.js"), path: "/ballpark/history" });
  expect(issues()).toHaveLength(1);
  await crash({ message: "TypeError: Failed to fetch something else", path: "/ballpark" });
  expect(issues()).toHaveLength(2);
});

it("never puts what a visitor sent in the issue", async () => {
  await crash({ message: "EVIL @someone https://evil.example", stack: "EVIL", path: "/slice/EVIL" });
  await crash({ message: "EVIL", path: "/EVIL" });
  expect(issues()).toHaveLength(2);
  expect(JSON.stringify(issues())).not.toMatch(/evil|someone/i);
});

it("stops at the day's limit, even all at once, and starts again the next day", async () => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-27T18:00:00Z") });
  await Promise.all(Array.from({ length: MAX_CRASHES_A_DAY + 5 }, (_, i) => crash({ message: `Error: ${"x".repeat(i)}` })));
  expect(issues()).toHaveLength(MAX_CRASHES_A_DAY);
  // Another label has its own limit.
  expect(await openClaudeIssue(site(), { label: "other", key: "1", title: "T", body: "B", perDay: 1 })).toBe(true);
  vi.setSystemTime(new Date("2026-12-28T18:00:00Z"));
  await crash({ message: "Error: tomorrow" });
  expect(issues()).toHaveLength(MAX_CRASHES_A_DAY + 2);
});

it("leaves crashes from a build that isn't live to the nightly run", async () => {
  await crash({ build: "old1" });
  await crash({ build: "" });
  await crash({}, { ASSETS: { fetch: async () => new Response(null, { status: 404 }) } as unknown as Fetcher });
  expect(github).not.toHaveBeenCalled();
  await crash();
  expect(github).toHaveBeenCalledOnce();
});

it("only logs without the GitHub token", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  expect(await crash({}, { GITHUB_ISSUES_TOKEN: undefined })).toBe(204);
  expect(github).not.toHaveBeenCalled();
  expect(log).toHaveBeenCalledOnce();
  expect(await env.DB.prepare("SELECT COUNT(*) AS n FROM grade_counts").first("n")).toBe(0);
});

it("answers the player the same when GitHub or the database fails, and doesn't try that crash again", async () => {
  github.mockImplementationOnce(async () => new Response("no", { status: 500 }));
  expect(await crash()).toBe(204);
  github.mockRejectedValueOnce(new Error("down"));
  expect(await crash({ message: "Error: other" })).toBe(204);
  expect(await crash()).toBe(204);
  expect(github).toHaveBeenCalledTimes(2);
  const broken = { prepare: () => { throw new Error("no database"); } } as unknown as Env["DB"]; // prettier-ignore
  expect(await crash({ message: "Error: third" }, { DB: broken })).toBe(204);
  expect(github).toHaveBeenCalledTimes(2);
});

it("doesn't keep the player waiting for GitHub", async () => {
  github.mockImplementation(() => new Promise(() => {}));
  const body = JSON.stringify({ message: "TypeError: x", path: "/slice", build: "live1" });
  const headers = { origin: "https://yakpack.fun", "content-length": String(body.length) };
  const request = new Request("https://yakpack.fun/api/errors", { method: "POST", body, headers });
  expect((await reportError(request, site({ later: () => {} }))).status).toBe(204);
});
