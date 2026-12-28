// Hivemind, played in a real browser against the real Worker: a game of 5 rounds to the final standings, with the host's
// rulings at the reveal, and someone who joins late. Rooms only (no Daily).
import { expect, type Locator, type Page } from "@playwright/test";
import { allReady, choose, newPlayer, test } from "./helpers";

async function answer(page: Page, text: string, bet: number) {
  await page.getByRole("textbox", { name: "Your answer" }).fill(text);
  await page.getByRole("button", { name: `Bet ${bet}`, exact: true }).click();
  await page.getByRole("button", { name: "Lock in" }).click();
}

async function drag(page: Page, from: Locator, to: Locator) {
  const [a, b] = [(await from.boundingBox())!, (await to.boundingBox())!];
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 5 });
  await page.mouse.up();
}

/** The host's finished matching: on to the standings. */
const done = (page: Page) => page.getByRole("button", { name: "Done" }).click();

/** A player's score in the standings. */
const score = (page: Page, name: string) => page.getByRole("listitem").filter({ hasText: new RegExp(`^\\d${name}`) });

test("a game of Matching to the final standings, with the host's rulings", async ({ browser }) => {
  test.setTimeout(90_000);
  const ann = await newPlayer(browser);
  const bob = await newPlayer(browser);
  await ann.goto("/hivemind");
  await ann.getByLabel("Your name").fill("Ann");
  await ann.getByRole("button", { name: "Create a room" }).click();
  await expect(ann).toHaveURL(/\?room=[A-Z]{4}$/);
  await choose(ann.getByRole("button", { name: "5", exact: true }));
  await bob.goto("/hivemind");
  await bob.getByLabel("Your name").fill("Bob");
  await bob.getByLabel("Join with a code").fill(new URL(ann.url()).searchParams.get("room")!);
  await bob.getByRole("button", { name: "Join" }).click();
  await allReady(ann, bob);

  // Round 1: the same answer, typed two ways. Bob's stays hidden until both are in.
  await expect(ann.getByText("Round 1 of 5 · Matching")).toBeVisible();
  await bob.getByRole("textbox", { name: "Your answer" }).fill("the Dogs!");
  await bob.getByRole("button", { name: "Lock in" }).click();
  await expect(bob.getByText("Now pick your bet.")).toBeVisible();
  await answer(bob, "the Dogs!", 5);
  await expect(bob.getByText("Locked in", { exact: true })).toBeVisible();
  await expect(ann.getByText("the Dogs!")).toBeHidden();
  await answer(ann, "dog", 3);
  await expect(bob.getByText("×2")).toBeVisible();
  await expect(bob.getByText("+6")).toBeVisible();
  await expect(bob.getByText("+10")).toBeVisible();
  await expect(bob.getByText("Waiting for Ann")).toBeVisible();
  await expect(bob.getByRole("button", { name: /^dog/i })).toBeHidden(); // Only the host has tiles.

  // The standings: the points go up, and Bob goes first.
  await done(ann);
  await expect(score(bob, "Ann")).toHaveText(/^2Ann\+66$/);
  await expect(score(bob, "Bob")).toHaveText(/^1Bob \(you\)\+1010$/);

  // Cy joins, and has used up the lowest bet for the round they missed.
  const cy = await newPlayer(browser);
  await cy.goto("/hivemind");
  await cy.getByLabel("Your name").fill("Cy");
  await cy.getByLabel("Join with a code").fill(new URL(ann.url()).searchParams.get("room")!);
  await cy.getByRole("button", { name: "Join" }).click();
  await ann.getByRole("button", { name: "Next round" }).click();

  // Round 2: two ways to say it, which only the host can know.
  await expect(cy.getByRole("button", { name: "1, used" })).toBeDisabled();
  await expect(ann.getByRole("button", { name: "3, used" })).toBeDisabled();
  await answer(ann, "Soda", 4);
  await answer(bob, "Pop", 2);
  await answer(cy, "Milk", 5);
  const tile = (text: string) => ann.getByRole("button", { name: new RegExp(`^${text}`) });
  await drag(ann, tile("Pop"), tile("Soda"));
  await expect(bob.getByText("+8")).toBeVisible(); // 4 × 2
  await expect(bob.getByText("+4")).toBeVisible();
  // Dragged back out, onto the category.
  await drag(ann, tile("Pop"), ann.getByText("Round 2 of 5"));
  await expect(bob.getByText("+4")).toBeHidden();
  // The same by tapping: Milk with Soda, then on its own.
  await tile("Milk").click();
  await tile("Soda").click();
  await expect(bob.getByText("+10")).toBeVisible();
  await tile("Milk").click();
  await ann.getByRole("button", { name: "On its own" }).click();
  await expect(bob.getByText("+10")).toBeHidden();
  await done(ann);
  await expect(bob.getByText("Nobody scored.")).toBeVisible();
  await expect(score(bob, "Bob")).toHaveText(/10$/);

  // The rest: Ann and Cy match each time, and Bob never does. The last bet's picked already.
  for (const [a, b, c] of [
    [5, 4, 4],
    [2, 3, 3],
  ] as const) {
    await ann.getByRole("button", { name: "Next round" }).click();
    await answer(ann, "Cat", a);
    await answer(bob, "Horse", b);
    await answer(cy, "cats", c);
    await expect(bob.getByText(`+${c * 2}`, { exact: true })).toBeVisible();
    await done(ann);
  }
  await ann.getByRole("button", { name: "Next round" }).click();
  for (const page of [ann, bob, cy]) {
    await page.getByRole("textbox", { name: "Your answer" }).fill("Fish");
    await page.getByRole("button", { name: "Lock in" }).click();
  }
  await done(ann);
  await ann.getByRole("button", { name: "Final scores" }).click();
  // Ann (3 + 5 + 2) × 2 + 1 × 3; Bob 5 × 2 + 1 × 3; Cy (4 + 3) × 2 + 2 × 3.
  await expect(bob.getByRole("heading", { name: "Ann wins! 🎉" })).toBeVisible();
  await expect(score(cy, "Ann")).toContainText(/4 of 5 right.*23$/);
  await expect(score(cy, "Bob")).toContainText(/2 of 5 right.*13$/);
  await expect(score(cy, "Cy")).toContainText(/3 of 5 right.*20$/);
  await expect(ann.getByRole("button", { name: "Play again" })).toBeEnabled();
});

test("Unique scores what nobody else said", async ({ browser }) => {
  const ann = await newPlayer(browser);
  const bob = await newPlayer(browser);
  await ann.goto("/hivemind");
  await ann.getByLabel("Your name").fill("Ann");
  await ann.getByRole("button", { name: "Create a room" }).click();
  await expect(ann).toHaveURL(/\?room=[A-Z]{4}$/);
  await choose(ann.getByRole("button", { name: "Unique" }));
  await bob.goto(ann.url());
  await allReady(ann, bob);
  await answer(ann, "Owl", 10);
  await answer(bob, "Bat", 1);
  // A tap meant for the last screen (a double tap on Lock in, say) doesn't rule on anyone.
  const no = ann.getByRole("button", { name: "Ann doesn't score" });
  await no.dispatchEvent("click");
  await expect(no).toBeEnabled();
  await expect(no).toHaveAttribute("aria-pressed", "false");
  // Cy joins at the reveal, and hasn't missed anything.
  const cy = await newPlayer(browser);
  await cy.goto(ann.url());
  await expect(cy.getByText("Owl")).toBeVisible();
  await expect(cy.getByText("No answer from")).toBeHidden();
  // (Leave ignores taps for a moment after it moves.)
  await expect(async () => {
    await cy.getByRole("button", { name: "Leave room" }).click({ timeout: 1000 });
    await expect(cy.getByRole("button", { name: "Create a room" })).toBeVisible({ timeout: 500 });
  }).toPass();
  await done(ann);
  await expect(score(ann, "Ann")).toHaveText(/10$/);
  await expect(bob.getByText("+1", { exact: true }).first()).toBeVisible();
  await ann.getByRole("button", { name: "Next round" }).click();
  await answer(ann, "Owl", 9);
  await answer(bob, "owls", 2);
  await expect(ann.getByRole("button", { name: "Ann doesn't score" })).toHaveAttribute("aria-pressed", "true");
  await ann.getByRole("button", { name: "Ann scores" }).dblclick();
  await done(ann);
  await expect(score(bob, "Ann")).toHaveText(/19$/);
  await expect(ann.getByText("That didn't go through.")).toBeHidden(); // The second tap had nothing to change.
});

test("a long match keeps its ×2 in the standings, which are read out in order", async ({ browser }) => {
  const ann = await newPlayer(browser);
  const bob = await newPlayer(browser);
  await ann.goto("/hivemind");
  await ann.getByLabel("Your name").fill("Ann");
  await ann.getByRole("button", { name: "Create a room" }).click();
  await expect(ann).toHaveURL(/\?room=[A-Z]{4}$/);
  await bob.goto(ann.url());
  await allReady(ann, bob);
  await answer(ann, "The one with all the loops in it", 2);
  await answer(bob, "A roller coaster that goes backwards", 7);
  await ann.getByRole("button", { name: /^The one/ }).click();
  await ann.getByRole("button", { name: /^A roller/ }).click();
  await done(ann);
  await expect(score(ann, "Ann")).toHaveText(/4$/);
  const [times, rows] = [(await ann.getByText("×2").boundingBox())!, (await ann.getByRole("list").boundingBox())!];
  expect(times.x + times.width).toBeLessThanOrEqual(rows.x + rows.width + 1);
  // Bob passed Ann, on the screen and in the page.
  await expect(ann.getByRole("listitem").first()).toContainText("14");
});
