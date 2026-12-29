// Hivemind, played in a real browser against the real Worker: a game of 5 rounds to the final standings, with the host's
// rulings at the reveal, and someone who joins late. Rooms only (no Daily).
import { type Browser, expect, type Locator, type Page } from "@playwright/test";
import { allReady, choose, leaveRoom, newPlayer, test } from "./helpers";
import { checkLayout } from "./layout";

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

/** It takes three to start, so Di joins too, and leaves once it has: the others carry on. */
async function startAsTwo(browser: Browser, ann: Page, bob: Page) {
  const di = await newPlayer(browser);
  await di.goto(ann.url());
  await allReady(ann, bob, di);
  await expect(di.getByRole("textbox", { name: "Your answer" })).toBeVisible();
  await leaveRoom(di);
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
  for (const page of [ann, bob]) {
    await checkLayout(page, "Lobby");
    await expect(page.getByText("Waiting for 1 more player", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Start game" })).toBeDisabled();
  }
  await startAsTwo(browser, ann, bob);

  // Round 1: the same answer, typed two ways. Bob's stays hidden until both are in.
  await expect(ann.getByText("Round 1 of 5 · Matching")).toBeVisible();
  for (const page of [ann, bob]) await checkLayout(page, "Round");
  await bob.getByRole("textbox", { name: "Your answer" }).fill("the Dogs!");
  await bob.getByRole("button", { name: "Lock in" }).click();
  await expect(bob.getByText("Now pick your bet.")).toBeVisible();
  await answer(bob, "the Dogs!", 5);
  await expect(bob.getByText("Locked in", { exact: true })).toBeVisible();
  await expect(ann.getByText("the Dogs!")).toBeHidden();
  // Bob's dot turns into a bee, on everyone's screen.
  const dotOf = (name: string) => ann.getByRole("list", { name: "Locked in" }).getByRole("listitem").filter({ hasText: name });
  await expect(dotOf("Bob").locator("svg")).toHaveCount(1);
  await expect(dotOf("You").locator("svg")).toHaveCount(0);
  await answer(ann, "dog", 3);
  await expect(bob.getByText("×2")).toBeVisible();
  await expect(bob.getByText("+6")).toBeVisible();
  await expect(bob.getByText("+10")).toBeVisible();
  await expect(bob.getByText("Ann is matching answers")).toBeVisible();
  for (const page of [ann, bob]) await checkLayout(page, "Matching");
  await expect(bob.getByRole("button", { name: /^dog/i })).toBeHidden(); // Only the host has tiles.

  // The standings: the points go up, and Bob goes first.
  await done(ann);
  await expect(score(bob, "Ann")).toHaveText(/^2Ann\+66$/);
  await expect(score(bob, "Bob")).toHaveText(/^1Bob\+1010$/);
  for (const page of [ann, bob]) await checkLayout(page, "Standings");
  // The rank is only a number (it once had the outline of the matching screen's drop zones).
  await expect(score(bob, "Bob").getByText("1", { exact: true })).toHaveCSS("border-top-width", "0px");

  // Cy joins, and has used up the lowest bet for the round they missed.
  const cy = await newPlayer(browser);
  await cy.goto("/hivemind");
  await cy.getByLabel("Your name").fill("Cy");
  await cy.getByLabel("Join with a code").fill(new URL(ann.url()).searchParams.get("room")!);
  await cy.getByRole("button", { name: "Join" }).click();
  await ann.getByRole("button", { name: "Next round" }).click();

  // Round 2: two ways to say it, which only the host can know.
  const bets = (page: Page) => page.getByRole("group", { name: "Your bet" }).getByRole("button");
  await expect(bets(cy)).toHaveText(["2", "3", "4", "5"]);
  await expect(bets(ann)).toHaveText(["1", "2", "4", "5"]);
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
  await expect(bob.getByText("No match")).toHaveCount(3);
  // One that's nonsense, and back.
  await tile("Milk").click();
  await ann.getByRole("button", { name: "Doesn't count" }).click();
  await expect(bob.getByText("Doesn't count")).toBeVisible();
  await tile("Milk").click();
  await ann.getByRole("button", { name: "Counts" }).click();
  await expect(bob.getByText("Doesn't count")).toBeHidden();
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
  // The last round's points go up on the final scores, and only then is there a winner.
  await ann.getByRole("button", { name: "Final scores" }).click();
  await expect(bob.getByRole("heading", { name: "Final scores" })).toBeVisible();
  await expect(bob.getByRole("heading", { name: "Fish ×3" })).toBeVisible();
  await expect(score(bob, "Bob")).toHaveText(/\+3/);
  // Ann (3 + 5 + 2) × 2 + 1 × 3; Bob 5 × 2 + 1 × 3; Cy (4 + 3) × 2 + 2 × 3.
  await expect(bob.getByRole("heading", { name: "Ann wins! 🎉" })).toBeVisible();
  for (const page of [ann, bob, cy]) await checkLayout(page, "Final");
  await expect(score(cy, "Ann")).toContainText(/4 of 5 right.*23$/);
  await expect(score(cy, "Bob")).toContainText(/2 of 5 right.*13$/);
  await expect(score(cy, "Cy")).toContainText(/3 of 5 right.*20$/);
  await expect(ann.getByRole("button", { name: "Play again" })).toBeEnabled();
  // Back after a reload: they've gone up already.
  await cy.reload();
  await expect(cy.getByRole("heading", { name: "Ann wins! 🎉" })).toBeVisible({ timeout: 2_000 });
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
  // Bob came straight in from the link, so the rules are here too.
  await bob.getByRole("button", { name: "How to play" }).click();
  await bob.getByRole("button", { name: "Got it" }).click();
  await startAsTwo(browser, ann, bob);
  await answer(ann, "Owl", 10);
  await answer(bob, "Bat", 1);
  // A tap meant for the last screen (a double tap on Lock in, say) doesn't rule on anyone.
  const no = ann.getByRole("button", { name: "Ann doesn't score" });
  await no.dispatchEvent("click");
  await expect(no).toBeEnabled();
  await expect(no).toHaveAttribute("aria-pressed", "false");
  for (const page of [ann, bob]) await checkLayout(page, "Unique");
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
  await startAsTwo(browser, ann, bob);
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

test("on a phone, a swipe scrolls the answers and a hold drags one", async ({ browser }) => {
  const ann = await newPlayer(browser, { viewport: { width: 375, height: 300 }, hasTouch: true, isMobile: true });
  const bob = await newPlayer(browser);
  await ann.goto("/hivemind");
  await ann.getByLabel("Your name").fill("Ann");
  await ann.getByRole("button", { name: "Create a room" }).click();
  await expect(ann).toHaveURL(/room=/);
  await bob.goto(ann.url());
  await startAsTwo(browser, ann, bob);
  await answer(ann, "Glass", 3);
  await answer(bob, "Glasses", 5);
  const glass = ann.getByRole("button", { name: /^Glass(?!es)/ });
  await expect(glass).toHaveAttribute("aria-disabled", "false");

  const cdp = await ann.context().newCDPSession(ann);
  const touch = (type: string, x: number, y: number) =>
    cdp.send("Input.dispatchTouchEvent", { type: type as "touchStart", touchPoints: type === "touchEnd" ? [] : [{ x, y }] });
  /** A finger on the tile, held for `hold` ms, then moved up or down by `by`. */
  const swipe = async (hold: number, by: number) => {
    await glass.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    const box = (await glass.boundingBox())!;
    const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
    await touch("touchStart", x, y);
    await ann.waitForTimeout(hold);
    for (let i = 1; i <= 8; i++) await touch("touchMove", x, y + (by * i) / 8);
    await touch("touchEnd", x, y + by);
  };
  const scrolled = () => ann.evaluate(() => window.scrollY);
  const start = await scrolled();
  await swipe(0, -100);
  await expect.poll(scrolled).toBeGreaterThan(start);
  await expect(bob.getByText("×2")).toBeVisible();
  // Held, then dragged off the match: the answers only look the same.
  await swipe(400, -130);
  await expect(bob.getByText("No match")).toHaveCount(2);
});
