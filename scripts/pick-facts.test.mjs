import { expect, test } from "vitest";
import { turn } from "./pick-facts.mjs";

const items = Array.from({ length: 20 }, (_, i) => `q${i}`);
const pick = (week, from = items) => turn(from, 4, week, (x) => x);

test("everything gets a turn before anything comes round again", () => {
  const weeks = [0, 1, 2, 3, 4].flatMap((week) => pick(week));
  expect(new Set(weeks).size).toBe(20);
  expect(pick(5)).toEqual(pick(0));
});

test("one more item hardly changes the order", () => {
  const kept = pick(0, [...items, "new"]).filter((x) => pick(0).includes(x));
  expect(kept.length).toBeGreaterThanOrEqual(3);
});
