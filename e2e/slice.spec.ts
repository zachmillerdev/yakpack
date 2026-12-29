// Slice, played in a real browser against the real Worker: a room with two players taking turns from start to finish,
// and a Daily pie played to its results.
import { expect, type Page } from "@playwright/test";
import { allReady, choose, newPlayer, pickFromList, startDaily, test } from "./helpers";
import { checkLayout } from "./layout";

let tries = 0;
/**
 * Takes a guess on your turn: a nonsense answer, or (for a pick-from-a-list category) a different suggestion each
 * time, so it may be right. Waits for the guess to count: the turn moving on, or the category ending. Gives up quietly
 * if the turn ends first (the clock).
 */
async function guess(page: Page) {
  const pick = page.getByRole("combobox");
  const free = page.getByLabel("Your answer");
  const box = pick.or(free);
  const refused = page.getByRole("alert");
  for (let attempt = 0; attempt < 5; attempt++) {
    if (!(await box.isVisible())) return;
    try {
      if (await pick.isVisible()) {
        await pickFromList(page, pick, tries++);
        await pick.press("Enter", { timeout: 3000 });
      } else {
        await free.fill(`Qwzx ${String.fromCharCode(97 + (tries++ % 26))}`, { timeout: 3000 });
        await free.press("Enter", { timeout: 3000 });
      }
      // It counts once the turn moves on: the box goes, or empties for your next turn when you're alone. (Read
      // without waiting, since it may be gone.)
      await expect(async () => {
        const values = await box.evaluateAll((els) => els.map((el) => (el as HTMLInputElement).value));
        expect(values.every((v) => v === "") || (await refused.isVisible())).toBe(true);
      }).toPass({ timeout: 10_000 });
    } catch {
      continue; // The box went mid-guess: look again.
    }
    // Refused (already guessed, which costs nothing, or a pick that didn't take): try another.
    if (!(await refused.isVisible())) return;
  }
}

/** Plays the current category until it's over: whoever's turn it is guesses. */
async function playCategory(pages: Page[], host: Page) {
  const over = host.getByText(/^(Time's up\.|Everyone's out of hearts\.|You're out of hearts\.|Every slice found!)$/);
  for (;;) {
    let turn: Page | undefined;
    await expect(async () => {
      turn = undefined;
      for (const page of pages) if (await page.getByLabel("Your answer").or(page.getByRole("combobox")).isVisible()) turn = page;
      expect(turn || (await over.isVisible())).toBeTruthy();
    }).toPass({ timeout: 15_000 });
    if (!turn) return;
    await guess(turn);
  }
}

test("two players take turns through a room's game to the final results", async ({ browser }) => {
  test.setTimeout(180_000);
  const ann = await newPlayer(browser);
  const bob = await newPlayer(browser);

  await ann.goto("/slice");
  await ann.getByLabel("Your name").fill("Ann");
  await ann.getByRole("button", { name: "Create a room" }).click();
  await expect(ann).toHaveURL(/\?room=[A-Z]{4}$/);
  const code = new URL(ann.url()).searchParams.get("room")!;

  await bob.goto("/slice");
  await bob.getByLabel("Your name").fill("Bob");
  await bob.getByLabel("Join with a code").fill(code);
  await bob.getByRole("button", { name: "Join" }).click();
  await expect(ann.getByRole("heading", { name: "Players (2/8)" })).toBeVisible();

  // One heart each, so a category ends after a few guesses.
  await choose(ann.getByRole("group", { name: "Hearts per category" }).getByRole("button", { name: "1", exact: true }));
  for (const page of [ann, bob]) await checkLayout(page, "Lobby");
  await allReady(ann, bob);

  for (let round = 1; round <= 5; round++) {
    for (const page of [ann, bob]) await expect(page.getByLabel(`Category ${round} of 5`)).toBeVisible({ timeout: 10_000 });
    if (round === 1) for (const page of [ann, bob]) await checkLayout(page, "Round");
    await playCategory([ann, bob], ann);
    // Everyone sees the whole pie; only the host moves on.
    await expect(bob.getByLabel(`Category ${round} of 5, done`)).toBeVisible();
    await expect(bob.getByRole("button", { name: /See standings|Next category|See final results/ })).toHaveCount(0);
    if (round === 1) for (const page of [ann, bob]) await checkLayout(page, "Reveal");
    if (round < 5) {
      await ann.getByRole("button", { name: "See standings" }).click();
      for (const page of [ann, bob]) await expect(page.getByRole("heading", { name: "Standings" })).toBeVisible();
      if (round === 1) for (const page of [ann, bob]) await checkLayout(page, "Standings");
    }
    await ann.getByRole("button", { name: round < 5 ? "Next category" : "See final results" }).click();
  }

  for (const page of [ann, bob]) await expect(page.getByRole("heading", { name: /won!|wins!|tie|Game over/ })).toBeVisible();
  for (const page of [ann, bob]) await checkLayout(page, "Final");
  await expect(ann.getByRole("button", { name: "Play again" })).toBeVisible();
});

test("plays today's Daily pie to its results", async ({ page }) => {
  test.setTimeout(120_000);
  await startDaily(page, "slice");
  for (let round = 1; round <= 5; round++) {
    await expect(page.getByLabel(`Category ${round} of 5`)).toBeVisible();
    await playCategory([page], page);
    await page
      .getByRole("button", { name: round < 5 ? "Next category" : "See your results" })
      .first()
      .click();
  }
  // Desktop and phone play the same day, so whoever finishes second gets a Top %.
  await expect(page.getByText(/First to play|Top \d+%/).first()).toBeVisible();
});

test("on a narrow phone a category fits the screen, and the scoreboard after it fits 8-letter names", async ({ browser }) => {
  const ann = await newPlayer(browser);
  const bob = await newPlayer(browser);
  for (const page of [ann, bob]) await page.setViewportSize({ width: 320, height: 700 });

  await ann.goto("/slice");
  await ann.getByLabel("Your name").fill("Samantha");
  await ann.getByRole("button", { name: "Create a room" }).click();
  await expect(ann).toHaveURL(/\?room=[A-Z]{4}$/);
  await bob.goto("/slice");
  await bob.getByLabel("Your name").fill("Jonathan");
  await bob.getByLabel("Join with a code").fill(new URL(ann.url()).searchParams.get("room")!);
  await bob.getByRole("button", { name: "Join" }).click();
  await expect(ann.getByRole("heading", { name: "Players (2/8)" })).toBeVisible();
  await choose(ann.getByRole("group", { name: "Hearts per category" }).getByRole("button", { name: "1", exact: true }));
  await allReady(ann, bob);

  // While it's played: no scoreboard, and nothing to scroll to.
  await expect(ann.getByText(/answers to find/)).toBeVisible({ timeout: 10_000 });
  await expect(ann.getByRole("heading", { name: "Scoreboard" })).toBeHidden();
  expect(await ann.evaluate(() => document.documentElement.scrollHeight - innerHeight)).toBeLessThanOrEqual(0);

  // Then everyone's points, with no name spilling out of its column or breaking onto a second line.
  await playCategory([ann, bob], ann);
  await ann.getByRole("button", { name: "See standings" }).click();
  await expect(ann.getByRole("heading", { name: "Standings" })).toBeVisible();
  for (const name of ["Samantha", "Jonathan"]) {
    const cell = ann.getByRole("listitem").getByText(name);
    await expect(cell).toBeVisible();
    expect(await cell.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
    expect(
      await cell.evaluate((el) => {
        const text = document.createRange();
        text.selectNodeContents(el.firstChild!);
        return text.getClientRects().length;
      }),
    ).toBe(1);
  }
});
