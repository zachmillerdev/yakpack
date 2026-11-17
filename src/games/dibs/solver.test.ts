// Finding words in a grid (solver.ts): paths through neighbouring tiles, each tile used once.
import { describe, expect, it } from "vitest";
import { buildTrie, findPath, findWords, isPath, neighbours, sideOf, solve } from "./solver";

// C A T S X
// D O G E X
// R A T S X
// B I R D X
// F I S H X
const LETTERS = "CATSXDOGEXRATSXBIRDXFISHX";
const WORDS = ["cat", "cats", "dog", "dogs", "goat", "rat", "rats", "bird", "fish", "toad", "cast", "tact", "frog", "ox"];

describe("the solver", () => {
  it("knows each tile's neighbours, diagonals included", () => {
    const near = neighbours(5);
    expect(near[0].sort((a, b) => a - b)).toEqual([1, 5, 6]);
    expect(near[12]).toHaveLength(8);
    expect(sideOf(LETTERS)).toBe(5);
    expect(() => sideOf("ABC")).toThrow("Not a square grid");
  });

  it("finds words along paths, never reusing a tile", () => {
    const found = findWords(LETTERS, WORDS);
    // dogs: D-O-G, then the S diagonally above the G. toad: T-O-A-D, zigzagging.
    expect(found).toEqual(expect.arrayContaining(["cat", "cats", "dog", "dogs", "rat", "rats", "bird", "fish", "goat", "toad"]));
    // tact needs a T next to the C; frog's F and R aren't neighbours; ox is too short.
    expect(found).not.toContain("tact");
    expect(found).not.toContain("frog");
    expect(found).not.toContain("ox");
  });

  it("agrees with the letter-tree solver", () => {
    const viaTree = [...solve(LETTERS, buildTrie(WORDS)).keys()].sort();
    expect(findWords(LETTERS, WORDS).sort()).toEqual(viaTree);
  });

  it("gives a path for a word, or null", () => {
    const path = findPath(LETTERS, "goat")!;
    expect(path.map((i) => LETTERS[i]).join("")).toBe("GOAT");
    expect(isPath(path, 5)).toBe(true);
    expect(findPath(LETTERS, "zebra")).toBeNull();
    expect(isPath([0, 2], 5)).toBe(false);
    expect(isPath([0, 1, 0], 5)).toBe(false);
  });
});
