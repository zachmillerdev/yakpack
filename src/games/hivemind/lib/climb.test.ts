import { describe, expect, it } from "vitest";
import { groupAnswers, newAnswer, ruleOn } from "../rules";
import type { Mode } from "../settings";
import { climbAt, climbMs, stepsOf } from "./climb";

function round(mode: Mode, ...texts: string[]) {
  let answers = groupAnswers(
    texts.map((text, i) => newAnswer(`p${i}`, text, i + 1)),
    mode,
  );
  if (mode === "match") answers = ruleOn(answers, { type: "match", home: "p1", group: "p0" }, mode);
  return stepsOf({
    settings: { mode, rounds: 10, seconds: 30 },
    answers: answers.map((a) => ({ ...a, name: a.playerId, color: 0 })),
  });
}

describe("the points going up", () => {
  const steps = round("match", "Soda", "Pop", "soda", "Milk", "milk", "Tea");

  it("takes matches one at a time, the smallest first", () => {
    expect(steps.map((s) => [s.said, s.times, [...s.gains]])).toEqual([
      [
        "Milk",
        2,
        [
          ["p3", 8],
          ["p4", 10],
        ],
      ],
      [
        "Soda, Pop",
        3,
        [
          ["p0", 3],
          ["p1", 6],
          ["p2", 9],
        ],
      ],
    ]);
  });
  it("takes everyone at once in Unique", () => {
    expect(round("unique", "Soda", "Pop", "Milk", "milk").map((s) => [s.said, [...s.gains]])).toEqual([
      [
        null,
        [
          ["p0", 1],
          ["p1", 2],
        ],
      ],
    ]);
  });
  it("starts from the scores before, and finishes one step before the next goes up", () => {
    const ids = ["p0", "p2", "p4", "p5"];
    const seen = (ms: number) => ids.map(climbAt(steps, ms).points);
    const half = climbMs([steps[0]!]);
    expect(climbAt(steps, 0).step).toBe(-1);
    expect(seen(0)).toEqual([0, 0, 0, 0]);
    expect(seen(half)).toEqual([0, 0, 10, 0]);
    expect(seen(climbMs(steps))).toEqual([3, 9, 10, 0]);
  });
  it("only changes places once a step's points are all in", () => {
    const early = climbAt(steps, climbMs([]) + 1200);
    expect(early.points("p4")).toBeGreaterThan(0);
    expect(early.settled("p4")).toBe(0);
    expect(early.gain("p4")).toBe(10);
    expect(early.gain("p2")).toBe(0);
  });
  it("has nothing to show when nobody scored", () => {
    const none = round("match", "Tea");
    expect(none).toEqual([]);
    expect(climbAt(none, climbMs(none)).points("p0")).toBe(0);
  });
});
