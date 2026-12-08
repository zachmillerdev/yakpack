import { describe, expect, it } from "vitest";
import { middleCut } from "./middleCut";

const upTo = (n: number) => (text: string) => text.length <= n;

describe("middleCut", () => {
  it("leaves a name that fits alone", () => {
    expect(middleCut("Chicago", upTo(10))).toBe("Chicago");
  });

  it("keeps as much of the end as fits", () => {
    expect(middleCut("Pirates of the Caribbean: Dead Man's Chest", upTo(40))).toBe("Pirates … Caribbean: Dead Man's Chest");
    expect(middleCut("Pirates of the Caribbean: Dead Man's Chest", upTo(26))).toBe("Pirates … Dead Man's Chest");
  });

  it("doesn't end the start or start the end on a small word when it can help it", () => {
    expect(middleCut("Pirates of the Caribbean: The Curse of the Black Pearl", upTo(26))).toBe("Pirates … Black Pearl");
  });

  it("drops the colon before the cut", () => {
    expect(middleCut("Harry Potter: Part 2", upTo(15))).toBe("Harry … Part 2");
  });

  it("keeps the first and last word when nothing else fits", () => {
    expect(middleCut("Pirates of the Caribbean: Dead Man's Chest", upTo(5))).toBe("Pirates … Chest");
  });
});
