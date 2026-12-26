import { afterEach, expect, it, vi } from "vitest";
import { browserName } from "./errors";
import { call } from "./test/helpers";

const IPHONE =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 19_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/19.1 Mobile/15E148 Safari/604.1";
const report = { message: "TypeError: x", stack: "at Room", path: "/slice", build: "b1" };
const send = (body: unknown, headers: Record<string, string> = {}) =>
  call("/api/errors", {
    method: "POST",
    body: JSON.stringify(body),
    headers: { origin: "https://yakpack.fun", "user-agent": IPHONE, ...headers },
  });

afterEach(() => vi.restoreAllMocks());

it("logs a page's error with its browser, and nothing else it was sent", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  expect((await send({ ...report, name: "Ann" }, { cookie: "yak_session=x" })).status).toBe(204);
  expect(log.mock.calls).toEqual([[{ event: "browser_error", ...report, browser: "Safari 19 on iPhone" }]]);
});

it("turns away other sites, junk, big reports and floods", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  expect((await send(report, { origin: "https://example.com" })).status).toBe(403);
  expect((await send({ message: 5 })).status).toBe(400);
  expect((await send({ message: "x".repeat(20_000) })).status).toBe(413);
  expect((await call("/api/errors")).status).toBe(405);
  expect(log).not.toHaveBeenCalled();

  const flood = await Promise.all(Array.from({ length: 15 }, () => send(report, { "cf-connecting-ip": "10.9.9.9" })));
  expect(flood.filter((r) => r.status === 204)).toHaveLength(10);
});

it("names browsers", () => {
  const names = {
    "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36":
      "Chrome 143 on Android",
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0":
      "Edg 143 on Windows",
    "Mozilla/5.0 (Web0S; Linux/SmartTV) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/87.0.3945.79 Safari/537.36 WebAppManager":
      "Chrome 87 on TV",
    "": "Other",
  };
  for (const [agent, name] of Object.entries(names)) expect(browserName(agent), agent).toBe(name);
});
