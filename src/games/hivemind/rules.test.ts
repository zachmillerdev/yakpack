import { describe, expect, it } from "vitest";
import { CATEGORIES } from "./categories";
import { type Answer, betsLeft, groupAnswers, pointsOf, ruleOn, sameAnswer } from "./rules";
import { type Mode, ROUND_COUNTS } from "./settings";

const round = (mode: Mode, ...texts: string[]) =>
  groupAnswers(
    texts.map((text, i) => ({ playerId: `p${i}`, text, bet: i + 1 })),
    mode,
  );
const points = (answers: Answer[]) => answers.map((a) => pointsOf(answers, a.playerId));

describe("the same answer", () => {
  it.each([
    ["Ice cream", "ice-cream"],
    ["icecream", "Ice Cream!"],
    ["a dog", "Dogs"],
    ["the beach", "beach"],
    ["Strawberries", "strawberry"],
    ["cookie", "Cookies"],
    ["dishes", "the dishes"],
    ["dish", "dishes"],
    ["tomatoes", "Tomato"],
    ["shoes", "shoe"],
    ["glasses", "glass"],
    ["mac & cheese", "Mac and cheese"],
    ["jalapeño", "jalapeno"],
    ["peperoni", "pepperoni"],
    ["brocolli", "broccoli"],
    ["my keys", "keys"],
    ["pepperonis", "pepperoni"],
    ["menus", "menu"],
    ["🍕", "🍕"],
  ])("%s = %s", (a, b) => {
    expect(sameAnswer(a, b)).toBe(true);
    expect(sameAnswer(b, a)).toBe(true);
  });
  it.each([
    ["cat", "car"],
    ["house", "mouse"],
    ["carrot", "parrot"],
    ["bus", "bug"],
    ["Toy Story 2", "Toy Story 3"],
    ["ham", "hamburger"],
    ["soda", "pop"],
    ["🍕", "🍔"],
    ["a", "b"],
  ])("%s ≠ %s", (a, b) => {
    expect(sameAnswer(a, b)).toBe(false);
  });
});

describe("scoring", () => {
  it("pays the bet for a match in Matching, and for being alone in Unique", () => {
    expect(points(round("match", "Dog", "dogs", "Cat"))).toEqual([1, 2, 0]);
    expect(points(round("unique", "Dog", "dogs", "Cat"))).toEqual([0, 0, 3]);
  });
  it("pays nothing without an answer", () => {
    expect(pointsOf(round("unique", "Dog"), "p9")).toBe(0);
  });
  it("goes by the host's ruling on each player", () => {
    const answers = round("match", "Soda", "Pop", "Milk", "milk");
    expect(points(answers)).toEqual([0, 0, 3, 4]);
    const both = ruleOn(ruleOn(answers, "p0", true), "p1", true);
    expect(points(both)).toEqual([1, 2, 3, 4]);
    expect(points(ruleOn(both, "p3", false))).toEqual([1, 2, 3, 0]);
  });
  it("changes nothing for a ruling that's already so, or on someone who didn't answer", () => {
    const answers = round("match", "Soda", "Pop");
    expect(ruleOn(answers, "p0", false)).toBe(answers);
    expect(ruleOn(answers, "p7", true)).toBe(answers);
  });
});

describe("bets", () => {
  it("can each be used once", () => {
    expect(betsLeft([], "a", 5)).toEqual([1, 2, 3, 4, 5]);
    expect(betsLeft([[{ playerId: "a", bet: 4 }], [{ playerId: "a", bet: 1 }]], "a", 5)).toEqual([2, 3, 5]);
  });
  it("lose the lowest left for a round without an answer", () => {
    expect(betsLeft([[{ playerId: "a", bet: 1 }], []], "a", 5)).toEqual([3, 4, 5]);
    expect(betsLeft([[], [], []], "a", 5)).toEqual([4, 5]);
  });
});

describe("categories", () => {
  it("are all different, and enough for a few long games in a row", () => {
    expect(new Set(CATEGORIES.map((c) => c.toLowerCase())).size).toBe(CATEGORIES.length);
    expect(CATEGORIES.length).toBeGreaterThan(Math.max(...ROUND_COUNTS) * 5);
  });
  it("are short, and read as one thing to name", () => {
    expect(CATEGORIES.filter((c) => c.length > 44 || !/^(A|An|Something) /.test(c))).toEqual([]);
  });
});
