import { expect, test } from "vitest";
import { crashId } from "../src/lib/crash.ts";
import { groupErrors, onlyCrash } from "./errors.mjs";

const browser = (more) => ({
  timestamp: 1,
  $metadata: { level: "error" },
  source: {
    event: "browser_error",
    message: "TypeError: x",
    path: "/slice",
    browser: "Chrome 143 on Android",
    build: "b1",
    stack: "at Room",
    ...more,
  },
});

test("groups errors by kind, most frequent first, and leaves out other logs", () => {
  const groups = groupErrors([
    { timestamp: 5, $metadata: { level: "log", message: "all good" } },
    { timestamp: 6, $metadata: { level: "error", message: "Couldn't save game 12" }, $workers: { entrypoint: "SliceRoom" } },
    browser(),
    browser({ path: "/dibs", build: "b2" }),
    { timestamp: 9, $metadata: { level: "error", message: "Couldn't save game 345" }, $workers: { entrypoint: "SliceRoom" } },
    { timestamp: 8, $metadata: { level: "error", message: "Couldn't save game 6" }, $workers: { entrypoint: "DibsRoom" } },
    { timestamp: 2, $workers: { outcome: "exceededCpu", eventType: "cron" } },
  ]);
  expect(groups.map((g) => [g.from, g.count, g.message, g.last, [...g.where]])).toEqual([
    ["worker", 3, "Couldn't save game 12", 9, ["SliceRoom", "DibsRoom"]],
    ["browser", 2, "TypeError: x", 1, ["/slice", "/dibs"]],
    ["worker", 1, "Unknown error", 2, ["cron"]],
  ]);
  expect([...groups[1].builds]).toEqual(["b1", "b2"]);
  expect(groupErrors([])).toEqual([]);
});

test("finds one kind of crash by its id", async () => {
  const events = [
    browser({ message: "Error: 12 left" }),
    browser({ message: "Error: 7 left", path: "/slice/daily/2026-12-27" }),
    browser({ message: "Error: 7 left", path: "/dibs" }),
    browser(),
    { $metadata: { level: "error", message: "Error: 12 left" } },
  ];
  expect(await onlyCrash(events, await crashId("Error: 5 left", "slice"))).toEqual(events.slice(0, 2));
});
