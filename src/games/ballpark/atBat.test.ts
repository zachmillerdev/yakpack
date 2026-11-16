// At-bats for the answer reveal (atBat.ts). Run with `npm test`.
import { describe, expect, it } from "vitest";
import { atBat, howFarOff } from "./atBat";

describe("atBat", () => {
  it.each([
    [null, 0, "K"],
    [5, 0, "K"],
    [5, 1, "1B"],
    [5, 49, "1B"],
    [5, 50, "2B"],
    [5, 89, "2B"],
    [5, 90, "3B"],
    [5, 99, "3B"],
    [5, 100, "HR"],
  ] as const)("guess %s with %i points is %s", (guess, points, result) => {
    expect(atBat(guess, points)).toBe(result);
  });
});

describe("howFarOff", () => {
  it.each([
    [111, 111, "count", "Spot on"],
    [111.3, 111, "count", "Spot on"],
    [150, 100, "count", "Too high by 50%"],
    [88, 100, "dollars", "Too low by 12%"],
    [340, 100, "count", "3.4× too high"],
    [20, 100, "km", "5× too low"],
    [200, 100, "count", "2× too high"],
    [0, 100, "count", "Way too low"],
    [40, 35, "percent", "Too high by 5%"],
    [12.5, 15, "percent", "Too low by 2.5%"],
    [1969, 1975, "year", "Too early by 6 years"],
    [1976, 1975, "year", "Too late by 1 year"],
    [19, 16, "ordinal", "Too high by 3"],
    [16, 16, "ordinal", "Spot on"],
  ] as const)("%s against %s (%s): %s", (guess, answer, unit, text) => {
    expect(howFarOff(guess, answer, unit)).toBe(text);
  });
});
