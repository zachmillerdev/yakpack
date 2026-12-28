// Think Twice, played in a real browser: answering a puzzle and its grade, a hint, giving up, and progress kept after a
// reload. Grading calls Claude, so the test answers /api/grade itself in the browser.
import { expect } from "@playwright/test";
import { test } from "./helpers";
import { PUZZLES } from "../src/games/think-twice/puzzles";

const [first, second, third] = PUZZLES;

test("answers a puzzle, takes a hint, gives up on the next, and carries on after a reload", async ({ page }) => {
  await page.route("**/api/grade", (route) => route.fulfill({ json: { verdict: "correct", feedback: "Nicely reasoned." } }));
  await page.goto("/think-twice");
  await expect(page.getByRole("heading", { name: first.title })).toBeVisible();

  // An answer first, then it's graded, with the puzzle's answer.
  await page.getByRole("button", { name: "Submit answer" }).click();
  await expect(page.getByRole("alert")).toHaveText("Write your answer first.");
  await page.getByLabel("Your answer").fill("It's 17 because of reasons.");
  await page.getByRole("button", { name: "Submit answer" }).click();
  await expect(page.getByText("Correct. Nicely reasoned.")).toBeVisible();
  await page.getByRole("button", { name: "Next puzzle →" }).click();

  // A hint, then giving up shows the answer.
  await expect(page.getByRole("heading", { name: second.title })).toBeVisible();
  await page.getByRole("button", { name: "Show a hint" }).click();
  await expect(page.getByText(second.hints[0])).toBeVisible();
  await page.getByRole("button", { name: "Show answer" }).click();
  await expect(page.getByRole("button", { name: "Next puzzle →" })).toBeVisible();

  // Progress is kept in the browser: a reload goes on to the next puzzle.
  await page.reload();
  await expect(page.getByRole("heading", { name: third.title })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Question 1: .*, correct$/ })).toBeVisible();
});
