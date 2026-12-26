// What strangers can send: names every object has (like "constructor"), and more than their share.
import { env } from "cloudflare:test";
import { afterEach, expect, it, vi } from "vitest";
import { dailyDay } from "../src/lib/daily/daily";
import { MAX_GRADES_A_DAY } from "./grade";
import { visitorKey } from "./http";
import worker from "./index";
import { previewFor } from "./previews";
import { call, newGuest } from "./test/helpers";

afterEach(() => vi.restoreAllMocks());

it("only knows real games, not what every object has", async () => {
  expect(await previewFor(new URL("https://yakpack.fun/constructor"), env)).toBeNull();
  const { cookie } = await newGuest();
  const body = JSON.stringify({ type: "constructor", categoryId: "x", vote: "like" });
  expect((await call("/api/votes", { method: "POST", cookie, body })).status).toBe(400);
});

it("counts an IPv6 visitor by their /64", () => {
  const key = (ip: string) => visitorKey(new Request("https://yakpack.fun", { headers: { "cf-connecting-ip": ip } }));
  expect(key("2001:db8:1:2:3:4:5:6")).toBe(key("2001:0db8:1:2::9"));
  expect(key("2001:db8:1:3::9")).not.toBe(key("2001:db8:1:2::9"));
  expect(key("203.0.113.7")).toBe("203.0.113.7");
});

it("stops grading once the site has had its day's worth", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const claude = vi
    .spyOn(globalThis, "fetch")
    .mockImplementation(async () => Response.json({ content: [{ type: "text", text: '{"verdict":"correct","feedback":"Yes."}' }] }));
  await env.DB.prepare("INSERT INTO grade_counts (day, n) VALUES (?, ?)")
    .bind(dailyDay(), MAX_GRADES_A_DAY - 1)
    .run();
  const grade = () =>
    worker.fetch(
      new Request("https://yakpack.fun/api/grade", {
        method: "POST",
        body: JSON.stringify({ id: "wason", answer: "E and 7" }),
      }),
      { ...env, ANTHROPIC_API_KEY: "test" },
    );
  expect((await grade()).status).toBe(200);
  expect((await grade()).status).toBe(503);
  expect(claude).toHaveBeenCalledTimes(1);
});
