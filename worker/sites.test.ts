// One address per page: www.yakpack.fun redirects to yakpack.fun, for good.
import { SELF } from "cloudflare:test";
import { expect, it } from "vitest";

it("redirects www.yakpack.fun to yakpack.fun", async () => {
  const res = await SELF.fetch("https://www.yakpack.fun/slice?room=KQTR", { redirect: "manual" });
  expect(res.status).toBe(301);
  expect(res.headers.get("location")).toBe("https://yakpack.fun/slice?room=KQTR");
});

it("serves the games on yakpack.fun without redirecting", async () => {
  expect((await SELF.fetch("https://yakpack.fun/ballpark", { redirect: "manual" })).status).not.toBe(301);
});
