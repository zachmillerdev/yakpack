// The two sites (src/lib/site.ts): zachmiller.dev's old game addresses redirect to yakpack.fun, its homepage and API
// stay put, and www addresses drop the www.
import { SELF } from "cloudflare:test";
import { expect, it } from "vitest";

const get = (url: string) => SELF.fetch(url, { redirect: "manual" });

it.each([
  ["https://zachmiller.dev/games", "https://yakpack.fun/"],
  ["https://zachmiller.dev/games/", "https://yakpack.fun/"],
  ["https://zachmiller.dev/games/ballpark?room=KQTR", "https://yakpack.fun/ballpark?room=KQTR"],
  ["https://zachmiller.dev/games/slice/daily/2026-11-15", "https://yakpack.fun/slice/daily/2026-11-15"],
  ["https://zachmiller.dev/games/think-twice", "https://yakpack.fun/think-twice"],
  ["https://zachmiller.dev/ballpark/history", "https://yakpack.fun/ballpark/history"],
  ["https://www.zachmiller.dev/games/slice", "https://zachmiller.dev/games/slice"],
  ["https://www.yakpack.fun/slice?room=KQTR", "https://yakpack.fun/slice?room=KQTR"],
])("redirects %s to %s for good", async (from, to) => {
  const res = await get(from);
  expect(res.status).toBe(301);
  expect(res.headers.get("location")).toBe(to);
});

it("leaves zachmiller.dev's homepage and API where they are", async () => {
  expect((await get("https://zachmiller.dev/api/me")).status).toBe(200);
  expect((await get("https://zachmiller.dev/")).status).not.toBe(301);
});

it("serves the games on yakpack.fun without redirecting", async () => {
  expect((await get("https://yakpack.fun/ballpark")).status).not.toBe(301);
});
