// Think Twice's puzzle data (playing it is in e2e/think-twice.spec.ts).
import { expect, it } from "vitest";
import { PUZZLES } from "./puzzles";
import { PUZZLE_COUNT } from "./puzzleCount";

it("keeps the home page's puzzle count in step with the puzzles", () => {
  expect(PUZZLE_COUNT).toBe(PUZZLES.length);
});
