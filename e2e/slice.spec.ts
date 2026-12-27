// Slice, played in a real browser against the real Worker: a room with two players taking turns from start to finish,
// and a Daily pie played to its results.
import { expect, type Page } from "@playwright/test";
import { choose, dispute, newPlayer, pickFromList, startDaily, test } from "./helpers";

let tries = 0;
/** The nonsense typed this category, for the Daily test. */
const typedOnes: string[] = [];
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
        const answer = `Qwzx ${String.fromCharCode(97 + (tries++ % 26))}`;
        await free.fill(answer, { timeout: 3000 });
        await free.press("Enter", { timeout: 3000 });
        typedOnes.push(answer);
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
  const over = host.getByText(/^(Category over|Every slice found!)$/);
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
  await ann.getByRole("button", { name: "Start game" }).first().click();

  for (let round = 1; round <= 5; round++) {
    for (const page of [ann, bob]) await expect(page.getByLabel(`Category ${round} of 5`)).toBeVisible({ timeout: 10_000 });
    await playCategory([ann, bob], ann);
    // Everyone sees the whole pie; only the host moves on.
    await expect(bob.getByLabel(`Category ${round} of 5, done`)).toBeVisible();
    await expect(bob.getByRole("button", { name: /Next category|See final results/ })).toHaveCount(0);
    await ann
      .getByRole("button", { name: round < 5 ? "Next category" : "See final results" })
      .first()
      .click();
  }

  for (const page of [ann, bob]) await expect(page.getByRole("heading", { name: /won!|wins!|tie|Game over/ })).toBeVisible();
  await expect(ann.getByRole("button", { name: "Play again" })).toBeVisible();
});

test("plays today's Daily pie to its results", async ({ page }) => {
  test.setTimeout(120_000);
  typedOnes.length = 0;
  await startDaily(page, "slice");
  for (let round = 1; round <= 5; round++) {
    await expect(page.getByLabel(`Category ${round} of 5`)).toBeVisible();
    await playCategory([page], page);
    // Typed answers can be disputed; picks from a list can't.
    const typed = page.getByRole("group", { name: "Guesses that didn't count" }).getByRole("button");
    if (typedOnes.length) await dispute(page, (await typed.first().textContent())!);
    else await expect(typed).toHaveCount(0);
    typedOnes.length = 0;
    await page
      .getByRole("button", { name: round < 5 ? "Next category" : "See your results" })
      .first()
      .click();
  }
  // Desktop and phone play the same day, so whoever finishes second gets a Top %.
  await expect(page.getByText(/First to play|Top \d+%/).first()).toBeVisible();
});

test("the scoreboard fits 8-letter names on one line on a narrow phone", async ({ browser }) => {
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
  await ann.getByRole("button", { name: "Start game" }).first().click();

  // The lobby lists the names too: wait for it to go, so it's the scoreboard that's measured.
  await expect(ann.getByRole("heading", { name: "Players (2/8)" })).toBeHidden();
  // Neither spilling out of its column (under the hearts) nor breaking onto a second line.
  for (const name of ["Samantha", "Jonathan"]) {
    const cell = ann.getByRole("listitem").getByText(name);
    await expect(cell).toBeVisible({ timeout: 10_000 });
    expect(await cell.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
    expect(
      await cell.evaluate((el) => {
        const text = document.createRange();
        text.selectNodeContents(el.firstChild!);
        return text.getClientRects().length;
      }),
    ).toBe(1);
  }
  await expect(ann.getByRole("listitem").getByText("You", { exact: true })).toBeHidden();
});
