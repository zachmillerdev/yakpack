import { describe, expect, it } from "vitest";
import type { ScoreCounts } from "../../../lib/daily/daily";
import { MAX_OTHERS, garden } from "./garden";

const kinds = (count: number, others: ScoreCounts) => garden(count, others).map((f) => f.kind);

describe("the Name them all garden", () => {
  it("stands you between the lists you've passed and the ones ahead", () => {
    const three: ScoreCounts = [
      [334, 1],
      [179, 1],
    ];
    expect(kinds(226, three)).toEqual(["passed", "you", "ahead"]);
    expect(kinds(0, three)).toEqual(["you", "ahead", "ahead"]);
    expect(kinds(400, three)).toEqual(["passed", "passed", "you"]);
    // As many as someone else: you've caught up.
    expect(kinds(334, three)).toEqual(["passed", "passed", "you"]);
    expect(kinds(3, [])).toEqual(["you"]);
  });

  it("grows with the list, the longest the tallest", () => {
    const heights = garden(226, [
      [334, 1],
      [179, 1],
    ]).map((f) => f.height);
    expect(heights).toEqual([...heights].sort((a, b) => a - b));
    expect(heights[2]).toBe(1);
    expect(garden(0, [])[0].height).toBe(0);
    // One name isn't a full-grown flower, even when nobody else has any.
    expect(garden(1, [])[0].height).toBeLessThan(0.3);
  });

  it("samples a crowd, the first and last always in it", () => {
    const crowd: ScoreCounts = Array.from({ length: 500 }, (_, i) => [i + 1, 2]);
    const flowers = garden(250, crowd);
    expect(flowers).toHaveLength(MAX_OTHERS + 1);
    expect(flowers.at(-1)).toMatchObject({ height: 1, kind: "ahead" });
    expect(kinds(499, crowd).at(-1)).toBe("ahead");
    // About half are shorter than a list in the middle.
    expect(flowers.findIndex((f) => f.kind === "you")).toBe(8);
  });
});
