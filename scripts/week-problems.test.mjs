import { expect, test } from "vitest";
import { weekProblems } from "./week-problems.mjs";
import { addDays } from "../src/lib/daily/daily.ts";

const FIRST = "2026-12-28";
/** A made-up game: 2 items a day, "x:1" and "x:2" both from the pool "x:", kinds by first letter. */
const game = {
  game: "slice",
  perDay: 2,
  itemIds: () => ["apple", "bread", "corn", "x:", "fresh"],
  title: (id) => (id === "gone" ? "A retired category" : id),
  group: (id) => id[0],
  poolId: (id) => id.replace(/:.*/, ":"),
};
const day = (offset, itemIds, featured = /** @type {object | null} */ ({})) => ({
  day: addDays(FIRST, offset),
  dailies: itemIds ? [{ game: "slice", number: 1, itemIds }] : [],
  featured,
});
const problems = (days, extra = {}) => weekProblems(days, { slice: { ...game, ...extra } }, FIRST);

test("a good week has nothing wrong", () => {
  expect(problems([day(-22, ["apple", "bread"]), day(0, ["apple", "bread"]), day(1, ["corn", "x:1"])])).toEqual([]);
});

test("finds what's missing, gone or doubled", () => {
  expect(problems([day(0, null, null)])).toEqual(["2026-12-28: no Woman of the day", "2026-12-28 slice: not picked"]);
  expect(problems([day(0, ["gone"])])).toEqual(["2026-12-28 slice: has 1 items, not 2", `2026-12-28 slice: "gone" doesn't exist`]);
  expect(problems([day(0, ["apple", "avocado"])])).toEqual([`2026-12-28 slice: has two of "a"`]);
  expect(problems([day(0, ["x:1", "x:2"])])[0]).toBe("2026-12-28 slice: has the same thing twice");
});

test("finds an item back too soon, from the days before today too", () => {
  expect(problems([day(-20, ["apple", "bread"]), day(1, ["apple", "corn"])])).toEqual([
    `2026-12-29 slice: "apple" was used 21 days before`,
  ]);
  expect(problems([day(0, ["x:1", "bread"]), day(2, ["x:2", "corn"])])).toEqual([`2026-12-30 slice: "x:2" was used 2 days before`]);
});

test("a game's own shorter wait is for its kinds, not for the very same item", () => {
  const days = (id) => [day(0, ["x:1", "bread"]), day(8, [id, "corn"])];
  expect(problems(days("x:2"), { repeatWindow: 5 })).toEqual([]);
  expect(problems(days("x:1"), { repeatWindow: 5 })).toHaveLength(1);
});

test("an item that isn't from a pool waits the game's own time", () => {
  const days = [day(0, ["apple", "bread"]), day(8, ["apple", "corn"])];
  expect(problems(days, { repeatWindow: 5 })).toEqual([]);
  expect(problems(days, { repeatWindow: 10 })).toHaveLength(1);
  // Or its own, when they differ by item.
  expect(problems(days, { repeatWindow: (id) => (id === "apple" ? 5 : 10) })).toEqual([]);
});

test("an item can come back early when nothing fresh could take its place", () => {
  const days = [day(-10, ["apple", "bread"]), day(0, ["apple", "corn"])];
  expect(problems(days)).toHaveLength(1);
  // Only two can go first, and the other was used even later.
  const slot = (id) => (id === "apple" || id === "fresh" ? 0 : 1);
  expect(problems([...days, day(-5, ["fresh", "x:1"])], { slot })).toEqual([]);
  // Or the other is a colour, and a colour was used this week.
  const family = (id) => (id === "fresh" || id === "x:" ? "colour" : undefined);
  expect(problems([...days, day(-5, ["corn2", "x:1"])], { slot, family, familyWindow: 6 })).toEqual([]);
  expect(problems([...days, day(-5, ["corn2", "x:1"])], { slot, family, familyWindow: 3 })).toHaveLength(1);
});
