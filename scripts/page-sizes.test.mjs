import { expect, test } from "vitest";
import { grown } from "./page-sizes.mjs";

test("lists what grew a lot, the most first", () => {
  const before = { home: 100_000, slice: 50_000, women: 1_000_000, tiny: 1_000 };
  const after = { home: 115_000, slice: 90_000, women: 1_050_000, tiny: 9_000, dibs: 500_000 };
  // Not the list of women (5%), the tiny page (8 kB) or the new one.
  expect(grown(before, after)).toEqual(["slice: 50 kB → 90 kB", "home: 100 kB → 115 kB"]);
});

test("shrinking is fine", () => {
  expect(grown({ home: 100_000 }, { home: 50_000 })).toEqual([]);
});
