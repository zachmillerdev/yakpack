import { describe, expect, it } from "vitest";
import { CATEGORIES } from "./categories";
import { type Answer, betsLeft, groupAnswers, newAnswer, pointsOf, type Ruling, ruleOn } from "./rules";
import { sameAnswer } from "./same";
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
const match = (home: string, group: string | null): Ruling => ({ type: "match", home, group });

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
    ["receipts", "reciepts"],
    ["toilet", "toliet"],
    ["mac n cheese", "mac & cheese"],
    ["M&Ms", "M&M"],
    ["sleep", "sleeping"],
    ["go to sleep", "sleeping"],
    ["swimming", "swim"],
    ["brush your teeth", "Brushing my teeth"],
    ["nail biting", "biting your nails"],
    ["TV", "television"],
    ["the fridge", "refrigerator"],
    ["doughnuts", "donut"],
    ["rainy", "rain"],
    ["Connect 4", "connect four"],
    ["cofee", "coffee"],
    ["cookiedough", "cookie dough"],
    ["die hard", "Diehard"],
    ["knives", "a knife"],
    ["mice", "mouse"],
    ["buses", "bus"],
    ["TVs", "tv"],
    ["movies", "movie"],
    ["pies", "pie"],
    ["swiming", "swimming"],
    ["पानी", "पानी"],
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
    ["❤️", "☀️"],
    ["a", "b"],
    ["baking", "biking"],
    ["butter", "batter"],
    ["ring", "earring"],
    ["ear", "earring"],
    ["new car", "new cat"],
    ["garage", "garbage"],
    ["ham", "ham and cheese"],
    ["parking", "packing"],
    ["パン", "バン"],
    ["Mr", "Mrs"],
    ["gas", "ga"],
  ])("%s ≠ %s", (a, b) => {
    expect(sameAnswer(a, b)).toBe(false);
  });
});

describe("scoring", () => {
  it("matches the same answers whichever comes first", () => {
    // Each of the last two is a typo away from the first, but not from the other.
    const [a, b, c] = ["lollipop", "lolipop", "lollypop"] as const;
    for (const texts of [
      [a, b, c],
      [a, c, b],
      [b, a, c],
      [b, c, a],
      [c, a, b],
      [c, b, a],
    ])
      // prettier-ignore
      expect(points(round("match", ...texts))).toEqual([3, 6, 9]);
  });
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
  it("matches an answer with another, and takes it out again", () => {
    const answers = round("match", "Soda", "Pop", "pop", "Milk");
    expect(points(answers)).toEqual([0, 4, 6, 0]);
    const matched = ruled("match", answers, match("p1", "p0"));
    expect(points(matched)).toEqual([3, 6, 9, 0]);
    expect(ruled("match", matched, match("p1", null))).toEqual(answers);
  });
  it("takes out the answer a group's named after", () => {
    const three = ruled("match", round("match", "Soda", "Pop", "Coke"), match("p1", "p0"), match("p2", "p0"));
    expect(points(three)).toEqual([3, 6, 9]);
    const two = ruled("match", three, match("p0", null));
    expect(points(two)).toEqual([0, 4, 6]);
    expect(points(ruled("match", two, match("p0", "p1")))).toEqual([3, 6, 9]);
  });
  it("moves an answer straight from one group to another", () => {
    const answers = ruled("match", round("match", "Soda", "Pop", "Milk", "milk"), match("p0", "p1"), match("p0", "p2"));
    expect(points(answers)).toEqual([3, 0, 9, 12]);
  });
  it("can take out a typo that was matched, but not split the same answer", () => {
    const answers = round("match", "broccoli", "brocolli", "Broccoli");
    expect(points(answers)).toEqual([3, 6, 9]);
    expect(points(ruled("match", answers, match("p1", null)))).toEqual([2, 0, 6]);
  });
  it("splits answers that only look the same", () => {
    const answers = round("match", "glass", "Glasses");
    expect(points(answers)).toEqual([2, 4]);
    expect(points(ruled("match", answers, match("p1", null)))).toEqual([0, 0]);
  });
  it("can say an answer doesn't count, however many gave it", () => {
    const count = (home: string, counts: boolean): Ruling => ({ type: "count", home, counts });
    const answers = round("match", "asdf", "Asdf", "Dog", "dog");
    const without = ruled("match", answers, count("p0", false));
    expect(points(without)).toEqual([0, 0, 6, 8]);
    expect(ruleOn(without, count("p0", false), "match")).toBe(without);
    expect(ruled("match", without, count("p0", true))).toEqual(answers);
    // Matched with one that counts, it does too, whichever was dragged.
    expect(points(ruled("match", without, match("p0", "p2")))).toEqual([4, 8, 12, 16]);
    expect(points(ruled("match", without, match("p2", "p0")))).toEqual([4, 8, 12, 16]);
    expect(ruleOn(round("unique", "Dog"), count("p0", false), "unique")[0]!.times).toBe(1);
  });
  it("says who scores in Unique", () => {
    const answers = round("unique", "Soda", "Pop", "Milk", "milk");
    expect(points(ruled("unique", answers, rule("p0", false), rule("p1", false), rule("p3", true)))).toEqual([0, 0, 0, 4]);
  });
  it("changes nothing when it's already so, for an answer or player that isn't there, or in the other mode", () => {
    const same = round("match", "Soda", "Pop");
    for (const r of [match("p0", "p0"), match("p0", null), match("p0", "p7"), match("p7", "p0"), rule("p0", true)])
      expect(ruleOn(same, r, "match")).toBe(same);
    const unique = round("unique", "Soda", "Pop");
    for (const r of [rule("p0", true), rule("p7", true), match("p0", "p1")]) expect(ruleOn(unique, r, "unique")).toBe(unique);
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
