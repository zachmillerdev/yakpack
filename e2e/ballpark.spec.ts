// Ballpark, played in a real browser against the real Worker: a room with two players from start to finish, and a
// Daily lineup played to its results.
import { expect, type Page } from "@playwright/test";
import { allReady, choose, leaveRoom, newPlayer, pickFromList, startDaily, test, translatePage } from "./helpers";
import { checkLayout } from "./layout";

/**
 * Answers the question on screen: a country (or other pick) from the list, or a number. Questions are random, so if
 * the number doesn't fit (a year, say), it tries a year instead.
 */
async function answer(page: Page) {
  const pick = page.getByRole("combobox");
  const number = page.getByLabel("Your guess");
  await expect(pick.or(number)).toBeVisible();
  if (await pick.isVisible()) {
    await pickFromList(page, pick);
    await pick.press("Enter");
  } else {
    for (const guess of ["50", "1990"]) {
      await number.fill(guess);
      await page.getByRole("button", { name: "Lock it in" }).click();
      // Locked in, or straight to the answer if everyone's in, or told the guess doesn't fit.
      const taken = page
        .getByText(/^Locked in:/)
        .or(page.getByText("Answer", { exact: true }))
        .or(page.getByText("You guessed"));
      const refused = page.getByRole("alert");
      await expect(taken.or(refused).first()).toBeVisible();
      if (await refused.isHidden()) return;
    }
    throw new Error("Neither guess fit the question");
  }
}

test("two players play a room from the lobby to the final score", async ({ browser }) => {
  test.setTimeout(90_000);
  const ann = await newPlayer(browser);
  const bob = await newPlayer(browser);

  await ann.goto("/ballpark");
  await ann.getByLabel("Your name").fill("Ann");
  await ann.getByRole("button", { name: "Create a room" }).click();
  await expect(ann).toHaveURL(/\?room=[A-Z]{4}$/);
  const code = new URL(ann.url()).searchParams.get("room")!;

  await bob.goto("/ballpark");
  await bob.getByLabel("Your name").fill("Bob");
  await bob.getByLabel("Join with a code").fill(code);
  await bob.getByRole("button", { name: "Join" }).click();
  await expect(bob.getByText("0 of 2 ready")).toBeVisible();
  await expect(ann.getByText("Players (2/8)")).toBeVisible();

  await choose(ann.getByRole("group", { name: "Number of questions" }).getByRole("button", { name: "5", exact: true }));
  await choose(ann.getByRole("button", { name: "Unlimited" }));
  for (const page of [ann, bob]) await checkLayout(page, "Lobby");
  await allReady(ann, bob);
  for (let round = 1; round <= 5; round++) {
    for (const page of [ann, bob]) await expect(page.getByText(`Question ${round} of 5`)).toBeVisible();
    if (round === 1) for (const page of [ann, bob]) await checkLayout(page, "Round");
    await answer(ann);
    if (round === 1) for (const page of [ann, bob]) await checkLayout(page, "Locked in");
    await answer(bob);
    // Both answered, so the answer's revealed, and only the host moves on.
    for (const page of [ann, bob]) await expect(page.getByText("Answer", { exact: true })).toBeVisible();
    await expect(bob.getByText("Waiting for Ann…")).toBeVisible();
    if (round === 1) for (const page of [ann, bob]) await checkLayout(page, "Reveal");
    // The last question's standings are the final ones.
    if (round === 5) break;
    await ann.getByRole("button", { name: "See standings" }).click();
    for (const page of [ann, bob]) await expect(page.getByRole("table")).toContainText("Bob");
    if (round === 1) for (const page of [ann, bob]) await checkLayout(page, "Standings");
    await ann.getByRole("button", { name: "Next question" }).click();
  }
  await ann.getByRole("button", { name: "See final results" }).click();

  for (const page of [ann, bob]) await expect(page.getByRole("heading", { name: /wins!|You win!|tie!/ })).toBeVisible();
  for (const page of [ann, bob]) await expect(page.getByRole("table")).toContainText("Last guess");
  for (const page of [ann, bob]) await checkLayout(page, "Final");
  // Another game needs everyone too: Ann waits for Bob, who has no settings to change.
  await expect(bob.getByRole("button", { name: "Change settings" })).toHaveCount(0);
  await ann.getByRole("button", { name: "Play again" }).click();
  await expect(ann.getByText("Waiting for Bob")).toBeVisible();
  await bob.getByRole("button", { name: "Play again" }).click();
  for (const page of [ann, bob]) await expect(page.getByText("Question 1 of 5")).toBeVisible({ timeout: 10_000 });
});

test("plays today's Daily lineup to its results", async ({ page }) => {
  await startDaily(page, "ballpark");

  for (let round = 1; round <= 5; round++) {
    await expect(page.getByText(`Question ${round} of 5`)).toBeVisible();
    await answer(page);
    const next = page.getByRole("button", { name: round < 5 ? "Next question" : "See your results" }).first();
    await next.click();
  }

  // Desktop and phone play the same day, so whoever finishes second gets a Top %.
  await expect(page.getByText(/First to play|Top \d+%/).first()).toBeVisible();
  await page.goto("/ballpark");
  await expect(page.getByRole("link", { name: "See results" })).toBeVisible();
});

test("keeps working on a page the browser has translated", async ({ page, browser }) => {
  await translatePage(page);
  const errors: Error[] = [];
  page.on("pageerror", (error) => errors.push(error));
  await page.goto("/ballpark");
  await page.getByRole("button", { name: "Create a room" }).click();
  await choose(page.getByRole("group", { name: "Number of questions" }).getByRole("button", { name: "5", exact: true }));
  await choose(page.getByRole("button", { name: "Unlimited" }));
  // Someone to start with, who then goes.
  const bob = await newPlayer(browser);
  await bob.goto(page.url());
  await allReady(page, bob);
  await expect(page.getByText("Question 1 of 5")).toBeVisible();
  await leaveRoom(bob);
  for (let round = 1; round <= 5; round++) {
    await expect(page.getByText(`Question ${round} of 5`)).toBeVisible();
    await answer(page);
    await page
      .getByRole("button", { name: round < 5 ? "Next question" : "See final results" })
      .first()
      .click();
  }
  await expect(page.getByRole("button", { name: "Play again" })).toBeDisabled();
  expect(errors).toEqual([]);
});
