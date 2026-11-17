// Dibs' scoring (pointsFor in settings.ts).
import { describe, expect, it } from "vitest";
import { pointsFor } from "./settings";

describe("points", () => {
  it("gives 1 point for 3 letters, and 1 more for each letter after that", () => {
    expect(["cat", "cats", "plant", "garden", "gardens", "gardener"].map((w) => pointsFor(w))).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it("doubles theme words", () => {
    expect(pointsFor("cat", { theme: true })).toBe(2);
    expect(pointsFor("plant", { theme: true })).toBe(6);
  });

  it("makes the hidden word worth 20, whatever its length or theme", () => {
    expect(pointsFor("saplings", { hidden: true })).toBe(20);
    expect(pointsFor("birdsong", { hidden: true, theme: true })).toBe(20);
  });
});
