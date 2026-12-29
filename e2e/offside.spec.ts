// Offside, played in a real browser against the real Worker: a room with two players from the lobby to the final
// standings, and a Daily lineup picked to its results. Rounds are random, so players are picked from the list's
// suggestions; whether a pick fits the rule is left to the unit tests.
import { expect, type Page } from "@playwright/test";
import { allReady, choose, newPlayer, pickFromList, test } from "./helpers";
import { checkLayout } from "./layout";

/** Picks a player from the suggestions (the `nth`, so picks differ) and sends it. */
async function pick(page: Page, nth = 0) {
  const box = page.getByRole("combobox");
  await pickFromList(page, box, nth);
  await box.press("Enter");
}

test("two players play a room from the lobby to the final standings", async ({ browser }) => {
  test.setTimeout(90_000);
  const ann = await newPlayer(browser);
  const bob = await newPlayer(browser);

  await ann.goto("/offside");
  await ann.getByLabel("Your name").fill("Ann");
  await ann.getByRole("button", { name: "Create a room" }).click();
  await expect(ann).toHaveURL(/\?room=[A-Z]{4}$/);
  const code = new URL(ann.url()).searchParams.get("room")!;

  await bob.goto("/offside");
  await bob.getByLabel("Your name").fill("Bob");
  await bob.getByLabel("Join with a code").fill(code);
  await bob.getByRole("button", { name: "Join" }).click();
  await expect(bob.getByText("0 of 2 ready")).toBeVisible();
  await expect(ann.getByText("Players (2/8)")).toBeVisible();

  await choose(ann.getByRole("group", { name: "Rounds" }).getByRole("button", { name: "3", exact: true }));
  await choose(ann.getByRole("button", { name: "Unlimited" }));
  for (const page of [ann, bob]) await checkLayout(page, "Lobby");
  await allReady(ann, bob);

  for (let round = 1; round <= 3; round++) {
    for (const page of [ann, bob]) await expect(page.getByText(`Round ${round} of 3`)).toBeVisible();
    if (round === 1) for (const page of [ann, bob]) await checkLayout(page, "Round");
    await pick(ann);
    await expect(ann.getByText(/^Your pick:/)).toBeVisible();
    // Picks stay hidden until everyone's in: Bob sees only that Ann has picked.
    await expect(bob.getByText("Ann ✓")).toBeVisible();
    if (round === 1) for (const page of [ann, bob]) await checkLayout(page, "Picked");
    await pick(bob, 1);
    // The reveal: everyone's pick and the best answer; only the host moves on.
    for (const page of [ann, bob]) await expect(page.getByText(/^Best/)).toBeVisible();
    await expect(bob.getByText("Waiting for Ann…")).toBeVisible();
    if (round === 1) for (const page of [ann, bob]) await checkLayout(page, "Reveal");
    if (round < 3) {
      await ann.getByRole("button", { name: "See standings" }).click();
      for (const page of [ann, bob]) await expect(page.getByRole("heading", { name: "Standings" })).toBeVisible();
      if (round === 1) for (const page of [ann, bob]) await checkLayout(page, "Standings");
    }
    await ann.getByRole("button", { name: round < 3 ? "Next round" : "See final standings" }).click();
  }

  for (const page of [ann, bob]) await expect(page.getByRole("heading", { name: /wins! 🎉|You win! 🎉|tie|Full time!/ })).toBeVisible();
  for (const page of [ann, bob]) await checkLayout(page, "Final");
  await expect(ann.getByRole("button", { name: "Play again" })).toBeVisible();
  await ann.getByRole("link", { name: "Every round and pick →" }).click();
  await expect(ann).toHaveURL(/\/offside\/results\//);
  await expect(ann.getByText("Bob").first()).toBeVisible();
});

test("picks today's Daily lineup to its results", async ({ page }) => {
  await page.goto("/offside");
  await page.getByRole("link", { name: "Play" }).click();
  await expect(page).toHaveURL(/\/offside\/daily\/\d{4}-\d{2}-\d{2}$/);

  // Five picks, each final: the team fills in below the search.
  for (let n = 0; n < 5; n++) {
    await pick(page, n);
    await expect(page.getByRole("combobox")).toHaveCount(n < 4 ? 1 : 0);
  }
  await expect(page.getByText("Your team")).toBeVisible();
  // Desktop and phone play the same day, so whoever finishes second gets a Top %.
  await expect(page.getByText(/First to play|Top \d+%/).first()).toBeVisible();
  await page.goto("/offside");
  await expect(page.getByRole("link", { name: "See results" })).toBeVisible();
});

test("a page from an older deploy reloads before the Daily, and a dropped save is tried again", async ({ page }) => {
  // The live version isn't this page's: it reloads once (the second check, straight after, lets it carry on).
  let checks = 0;
  await page.route("**/version.json", (route) => {
    checks++;
    return route.fulfill({ json: { id: "a-newer-build" } });
  });
  let saves = 0;
  await page.route(/\/api\/offside\/daily\/[\d-]+\/finish$/, (route) => (saves++ ? route.continue() : route.abort("connectionreset")));
  await page.goto("/offside");
  await page.getByRole("link", { name: "Play" }).click();
  // The page loads twice before there's anything to pick from, which takes a busy machine more than a pick's 3 seconds.
  await expect(page.getByRole("combobox")).toBeVisible({ timeout: 15_000 });
  for (let n = 0; n < 5; n++) await pick(page, n);
  await expect(page.getByText(/First to play|Top \d+%/).first()).toBeVisible();
  expect(checks).toBe(2);
  expect(saves).toBe(2);
});
