import { describe, expect, it } from "vitest";
import { CATEGORIES } from "./categories";
import { type Answer, betsLeft, groupAnswers, isJoined, newAnswer, pointsOf, type Ruling, ruleOn, sameAnswer } from "./rules";
import { type Mode, ROUND_COUNTS } from "./settings";

const round = (mode: Mode, ...texts: string[]) =>
  groupAnswers(
    texts.map((text, i) => newAnswer(`p${i}`, text, i + 1)),
    mode,
  );
const points = (answers: Answer[]) => answers.map((a) => pointsOf(answers, a.playerId));
/** The points after each ruling in turn. */
const ruled = (mode: Mode, answers: Answer[], ...rulings: Ruling[]) => rulings.reduce((all, r) => ruleOn(all, r, mode), answers);
const rule = (playerId: string, scores: boolean): Ruling => ({ type: "rule", playerId, scores });
const join = (group: string, to: string): Ruling => ({ type: "join", group, to });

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
  it("pays the bet times how many said it in Matching, and the bet for being alone in Unique", () => {
    expect(points(round("match", "Dog", "dogs", "Cat"))).toEqual([2, 4, 0]);
    expect(points(round("match", "Dog", "dogs", "the dog", "Cat"))).toEqual([3, 6, 9, 0]);
    expect(points(round("unique", "Dog", "dogs", "Cat"))).toEqual([0, 0, 3]);
  });
  it("pays nothing without an answer", () => {
    expect(pointsOf(round("unique", "Dog"), "p9")).toBe(0);
  });
});

describe("the host's rulings", () => {
  it("joins two answers that are the same, and splits them again", () => {
    const answers = round("match", "Soda", "Pop", "pop", "Milk");
    expect(points(answers)).toEqual([0, 4, 6, 0]);
    const joined = ruled("match", answers, join("p0", "p1"));
    expect(points(joined)).toEqual([3, 6, 9, 0]);
    expect(isJoined(joined, "p1")).toBe(true);
    expect(ruled("match", joined, { type: "split", group: "p1" })).toEqual(answers);
  });
  it("joins groups of more than one, and joined ones to others", () => {
    const answers = round("match", "Soda", "soda", "Pop", "pop", "Coke");
    const joined = ruled("match", answers, join("p0", "p2"), join("p2", "p4"));
    expect(points(joined)).toEqual([5, 10, 15, 20, 25]);
    expect(ruled("match", joined, { type: "split", group: "p4" })).toEqual(answers);
  });
  it("rules someone out: they aren't a match for the others", () => {
    const three = round("match", "Bat", "bats", "bat");
    const two = ruled("match", three, rule("p1", false));
    expect(points(two)).toEqual([2, 0, 6]);
    const none = ruled("match", two, rule("p2", false));
    expect(points(none)).toEqual([0, 0, 0]);
    expect(ruled("match", none, rule("p2", true), rule("p1", true))).toEqual(three);
  });
  it("can't score someone who matched nobody in Matching", () => {
    const answers = round("match", "Soda", "Pop", "pop");
    expect(ruled("match", answers, rule("p0", true))).toBe(answers);
    const out = ruled("match", answers, rule("p1", false));
    expect(ruled("match", out, rule("p2", true))).toBe(out);
    expect(ruled("match", out, rule("p1", true))).toEqual(answers);
  });
  it("keeps someone who's ruled out, out when their answer's joined", () => {
    const answers = ruled("match", round("match", "Pop", "pop", "Soda"), rule("p1", false));
    expect(points(ruled("match", answers, join("p2", "p0")))).toEqual([2, 0, 6]);
  });
  it("has the final say in Unique too", () => {
    const answers = round("unique", "Soda", "Pop", "Milk", "milk");
    expect(points(ruled("unique", answers, rule("p0", false), rule("p1", false), rule("p3", true)))).toEqual([0, 0, 0, 4]);
  });
  it("changes nothing when it's already so, or for a player or group that isn't there", () => {
    const answers = round("match", "Soda", "Pop");
    for (const r of [rule("p0", false), rule("p7", true), join("p0", "p0"), join("p0", "p7"), { type: "split", group: "p0" } as const])
      expect(ruleOn(answers, r, "match")).toBe(answers);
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
