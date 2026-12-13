// Ballpark's scoring and number parsing (scoring.ts). Run with `npm test`.
import { describe, expect, it } from "vitest";
import {
  formatValue,
  guessWithScale,
  hasScales,
  hasTypedScale,
  parseGuess,
  scoreGuess,
  signedDistance,
  unitAdornment,
  withCommas,
} from "./scoring";

describe("scoreGuess", () => {
  it("gives 100 for the exact answer, in every unit", () => {
    for (const unit of ["percent", "dollars", "count", "times", "km", "years", "meters", "minutes", "hours", "mph", "ordinal"] as const) {
      expect(scoreGuess(42, 42, unit), unit).toBe(100);
    }
    expect(scoreGuess(1969, 1969, "year")).toBe(100);
  });

  it("only gives 100 when spot on, give or take rounding", () => {
    expect(scoreGuess(200, 193, "count")).toBe(99);
    expect(scoreGuess(197, 193, "count")).toBe(99);
    expect(scoreGuess(195, 193, "count")).toBe(100);
    expect(scoreGuess(2.2, 2.205, "times")).toBe(100);
    expect(scoreGuess(28, 28.35, "count")).toBe(100);
    expect(scoreGuess(5000, 4961, "count")).toBe(100);
    expect(scoreGuess(87, 87, "percent")).toBe(100);
    expect(scoreGuess(1938, 1937, "year")).toBe(99);
    expect(scoreGuess(17, 16, "ordinal")).toBe(93);
  });

  it("is stricter for a question with a spread", () => {
    // 10% off scores 50 with a spread of 1.1.
    expect(scoreGuess(110, 100, "count", 1.1)).toBe(50);
    expect(scoreGuess(200, 193, "count", 1.1)).toBe(91);
    expect(scoreGuess(210, 193, "count", 1.1)).toBe(58);
    expect(scoreGuess(250, 193, "count", 1.1)).toBe(1);
    // Rounding still counts as spot on.
    expect(scoreGuess(28, 28.35, "count", 1.1)).toBe(100);
    // Percentages too, on their own scale.
    expect(scoreGuess(60, 50, "percent", 1.5)).toBeLessThan(scoreGuess(60, 50, "percent"));
    // Years and places in a sequence keep their own scales.
    expect(scoreGuess(1950, 1937, "year", 1.1)).toBe(scoreGuess(1950, 1937, "year"));
  });

  it("gives 50 for a factor of 2, too high or too low", () => {
    expect(scoreGuess(200, 100, "count")).toBe(50);
    expect(scoreGuess(50, 100, "count")).toBe(50);
  });

  it("gives about 93 for 25% off and about 6 for a factor of 4", () => {
    expect(scoreGuess(125, 100, "dollars")).toBe(93);
    expect(scoreGuess(80, 100, "dollars")).toBe(93);
    expect(scoreGuess(400, 100, "dollars")).toBe(6);
  });

  it("gets lower the further off the guess is", () => {
    const scores = [100, 110, 150, 200, 400, 1000].map((g) => scoreGuess(g, 100, "count"));
    expect(scores).toEqual([...scores].sort((a, b) => b - a));
  });

  it("gives 0 for guesses that can't be scored", () => {
    expect(scoreGuess(0, 100, "count")).toBe(0);
    expect(scoreGuess(-5, 100, "dollars")).toBe(0);
    expect(scoreGuess(Number.NaN, 100, "count")).toBe(0);
    expect(scoreGuess(Number.POSITIVE_INFINITY, 100, "count")).toBe(0);
  });

  it("compares percentages by how close they are to 0% or 100%", () => {
    // 2% vs 4% is a big miss; 47% vs 49% is tiny.
    expect(scoreGuess(4, 2, "percent")).toBeLessThan(60);
    expect(scoreGuess(49, 47, "percent")).toBeGreaterThan(95);
    // The same near 100%.
    expect(scoreGuess(95, 98, "percent")).toBeLessThan(scoreGuess(47, 50, "percent"));
    // 0% and 100% are allowed as guesses.
    expect(scoreGuess(0, 2, "percent")).toBeGreaterThanOrEqual(0);
    expect(scoreGuess(100, 98, "percent")).toBeGreaterThanOrEqual(0);
  });

  it("compares years by how long ago they were", () => {
    // 10 years off is a big miss for 1969 but a good guess for 1096.
    expect(scoreGuess(1979, 1969, "year")).toBeLessThan(scoreGuess(1106, 1096, "year"));
    // Off by 20% of the time since the event scores 50.
    const now = new Date().getUTCFullYear();
    const answer = 1900;
    expect(scoreGuess(now - (now - answer) * 1.2, answer, "year")).toBe(50);
  });

  it("scores places in a sequence by how many places apart they are", () => {
    expect(scoreGuess(19, 16, "ordinal")).toBe(50);
    expect(scoreGuess(13, 16, "ordinal")).toBe(50);
    expect(scoreGuess(17, 16, "ordinal")).toBe(93);
  });
});

describe("signedDistance", () => {
  it("is negative when too low and positive when too high", () => {
    expect(signedDistance(50, 100, "count")).toBeLessThan(0);
    expect(signedDistance(200, 100, "count")).toBeGreaterThan(0);
    expect(signedDistance(1950, 1969, "year")).toBeLessThan(0);
    expect(signedDistance(30, 40, "percent")).toBeLessThan(0);
  });

  it("is ±ln 2 for a factor of 2", () => {
    expect(signedDistance(200, 100, "count")).toBeCloseTo(Math.LN2);
    expect(signedDistance(50, 100, "count")).toBeCloseTo(-Math.LN2);
  });
});

describe("parseGuess", () => {
  it("reads typed numbers, with commas, scales and units", () => {
    for (const row of [
      ["12", 12],
      ["1.5", 1.5],
      [".5", 0.5],
      ["1,500", 1500],
      ["2,500,000", 2_500_000],
      ["1.5k", 1500],
      ["100K", 100_000],
      ["3m", 3_000_000],
      ["3 million", 3_000_000],
      ["2.9 billion", 2_900_000_000],
      ["2bn", 2_000_000_000],
      ["1 trillion", 1e12],
      ["$150,000", 150_000],
      ["$142m", 142_000_000],
      ["7%", 7],
      ["2.1x", 2.1],
      ["2.1×", 2.1],
      ["12 km", 12],
      ["5 years", 5],
      ["30 minutes", 30],
      ["60 mph", 60],
      ["  42  ", 42],
    ] as const) {
      const [text, value] = row;
      expect(parseGuess(text), JSON.stringify(row)).toBe(value);
    }
  });

  it("rejects what isn't a number", () => {
    for (const row of ["", "abc", "eleven", "-5", "1.5.5", "5 apples", "abc-1.5e3", "1e5", "k"]) {
      const text = row;
      expect(parseGuess(text), JSON.stringify(row)).toBeNull();
    }
  });
});

describe("scale buttons", () => {
  it("multiply what was typed", () => {
    expect(guessWithScale("40", "thousand")).toBe(40_000);
    expect(guessWithScale("2.5", "million")).toBe(2_500_000);
    expect(guessWithScale("3", "billion")).toBe(3_000_000_000);
    expect(guessWithScale("40", null)).toBe(40);
  });

  it("don't apply when the typed text already has a scale", () => {
    expect(hasTypedScale("3m")).toBe(true);
    expect(hasTypedScale("2 billion")).toBe(true);
    expect(hasTypedScale("40")).toBe(false);
    expect(guessWithScale("3m", "thousand")).toBe(3_000_000);
  });

  it("leave unreadable text unreadable", () => {
    expect(guessWithScale("abc", "million")).toBeNull();
  });

  it("only show for counts and dollars of 10,000 or more", () => {
    expect(hasScales({ unit: "count", answer: 35 })).toBe(false);
    expect(hasScales({ unit: "dollars", answer: 9_999 })).toBe(false);
    expect(hasScales({ unit: "count", answer: 10_000 })).toBe(true);
    expect(hasScales({ unit: "dollars", answer: 2.9e9 })).toBe(true);
    expect(hasScales({ unit: "km", answer: 384_400 })).toBe(false);
  });
});

describe("withCommas", () => {
  it("groups a typed number in threes", () => {
    expect(withCommas("500000", 6)).toEqual({ text: "500,000", caret: 7 });
    expect(withCommas("1234.56", 7)).toEqual({ text: "1,234.56", caret: 8 });
    expect(withCommas("999", 3)).toEqual({ text: "999", caret: 3 });
    expect(withCommas("", 0)).toEqual({ text: "", caret: 0 });
  });

  it("fixes commas after a delete", () => {
    expect(withCommas("1,00", 4)).toEqual({ text: "100", caret: 3 });
    expect(withCommas("1000", 1)).toEqual({ text: "1,000", caret: 1 });
  });

  it("keeps the cursor by the same digit when typing in the middle", () => {
    // "1,000" with a 5 typed after the 1.
    expect(withCommas("15,000", 2)).toEqual({ text: "15,000", caret: 2 });
    // "10,000" with a 5 typed after the comma.
    expect(withCommas("10,5000", 4)).toEqual({ text: "105,000", caret: 3 });
  });

  it("leaves words and units alone", () => {
    expect(withCommas("3m", 2)).toEqual({ text: "3m", caret: 2 });
    expect(withCommas("2 billion", 9)).toEqual({ text: "2 billion", caret: 9 });
    expect(withCommas("$5000", 5)).toEqual({ text: "$5000", caret: 5 });
  });
});

describe("formatValue", () => {
  it("shows values in their units", () => {
    for (const row of [
      [7, "percent", undefined, "7%"],
      [33.33, "percent", undefined, "33.3%"],
      [1_070_000, "dollars", undefined, "$1.07 million"],
      [2_900_000_000, "dollars", undefined, "$2.9 billion"],
      [38_000_000_000_000, "dollars", undefined, "$38 trillion"],
      [450, "dollars", undefined, "$450"],
      [2.1, "times", undefined, "2.1×"],
      [440_000, "km", undefined, "440,000 km"],
      [1969, "year", undefined, "1969"],
      [13_737, "count", "summits", "13,737 summits"],
      [42, "count", undefined, "42"],
    ] as const) {
      const [value, unit, label, text] = row;
      expect(formatValue(value, unit, label), JSON.stringify(row)).toBe(text);
    }
  });

  it("writes places as 1st, 2nd, 3rd…", () => {
    for (const row of [
      [1, "1st"],
      [2, "2nd"],
      [3, "3rd"],
      [4, "4th"],
      [11, "11th"],
      [12, "12th"],
      [13, "13th"],
      [21, "21st"],
      [22, "22nd"],
      [47, "47th"],
      [101, "101st"],
      [111, "111th"],
    ] as const) {
      const [n, text] = row;
      expect(formatValue(n, "ordinal"), JSON.stringify(row)).toBe(text);
    }
  });
});

describe("unitAdornment", () => {
  it("puts the unit around the guess box", () => {
    expect(unitAdornment({ unit: "percent" })).toEqual({ suffix: "%" });
    expect(unitAdornment({ unit: "dollars" })).toEqual({ prefix: "$" });
    expect(unitAdornment({ unit: "count", countLabel: "moons" })).toEqual({ suffix: "moons" });
    expect(unitAdornment({ unit: "year" })).toEqual({});
  });
});
