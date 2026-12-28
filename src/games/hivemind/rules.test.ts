import { describe, expect, it } from "vitest";
import { CATEGORIES } from "./categories";
import { betsLeft, fixAnswers, groupAnswers, pointsOf, sameAnswer } from "./rules";
import { ROUND_COUNTS } from "./settings";

const round = (...texts: string[]) => groupAnswers(texts.map((text, i) => ({ playerId: `p${i}`, text, bet: i + 1 })));
const points = (answers: ReturnType<typeof round>, mode: "match" | "unique") => answers.map((a) => pointsOf(answers, a.playerId, mode));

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
    const answers = round("Dog", "dogs", "Cat");
    expect(points(answers, "match")).toEqual([1, 2, 0]);
    expect(points(answers, "unique")).toEqual([0, 0, 3]);
  });
  it("pays nothing without an answer", () => {
    expect(pointsOf(round("Dog"), "p9", "unique")).toBe(0);
  });
  it("follows the host's fixes", () => {
    const answers = round("Soda", "Pop", "Milk");
    const joined = fixAnswers(answers, { type: "join", group: "p1", to: "p0" });
    expect(points(joined, "match")).toEqual([1, 2, 0]);
    expect(points(fixAnswers(joined, { type: "split", group: "p0" }), "match")).toEqual([0, 0, 0]);
    const out = fixAnswers(joined, { type: "count", group: "p0", counts: false });
    expect(points(out, "match")).toEqual([0, 0, 0]);
    expect(points(fixAnswers(out, { type: "count", group: "p0", counts: true }), "match")).toEqual([1, 2, 0]);
  });
  it("changes nothing for a fix that's already so, or for a group that isn't there", () => {
    const answers = round("Soda", "Pop");
    expect(fixAnswers(answers, { type: "count", group: "p0", counts: true })).toBe(answers);
    expect(fixAnswers(answers, { type: "split", group: "p0" })).toBe(answers);
    expect(fixAnswers(answers, { type: "join", group: "p0", to: "p0" })).toBe(answers);
    expect(fixAnswers(answers, { type: "join", group: "p0", to: "p7" })).toBe(answers);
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
