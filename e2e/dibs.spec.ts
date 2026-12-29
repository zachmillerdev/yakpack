// Dibs, played in a real browser against the real Worker: a room with two players racing for words, from the lobby to
// the standings, and a Daily played to its results. Grids are random, so the tests read the grid's word list from
// what the server sends, then type words from it.
import { expect, type Page } from "@playwright/test";
import type { PublicGrid } from "../src/games/dibs/protocol";
import { allReady, choose, newPlayer, startDaily, test } from "./helpers";
import { checkLayout } from "./layout";

/** Types a word on the keyboard and sends it. */
async function send(page: Page, word: string) {
  await page.keyboard.type(word);
  await page.keyboard.press("Enter");
}

/** The grid a room sends this page, once it's dealt. */
function roomGrid(page: Page): Promise<PublicGrid> {
  return new Promise((resolve) => {
    page.on("websocket", (ws) =>
      ws.on("framereceived", ({ payload }) => {
        const msg = String(payload).startsWith("{") ? JSON.parse(String(payload)) : null;
        if (msg?.type === "state" && msg.room.grid) resolve(msg.room.grid);
      }),
    );
  });
}

/** Ordinary words (not the hidden one), shortest first, so they're quick to type. */
const plainWords = (grid: PublicGrid) => grid.words.filter((w) => w !== grid.hidden).sort((a, b) => a.length - b.length);

test("two players race for words in a room, and see the standings", async ({ browser }) => {
  // A round lasts 3 seconds here, on the room's own clock (DIBS_ROUND_SECONDS in serve.mjs).
  test.setTimeout(60_000);
  const ann = await newPlayer(browser);
  const bob = await newPlayer(browser);
  const annGrid = roomGrid(ann);

  await ann.goto("/dibs");
  await ann.getByLabel("Your name").fill("Ann");
  await ann.getByRole("button", { name: "Create a room" }).click();
  await expect(ann).toHaveURL(/\?room=[A-Z]{4}$/);
  const code = new URL(ann.url()).searchParams.get("room")!;

  await bob.goto("/dibs");
  await bob.getByLabel("Your name").fill("Bob");
  await bob.getByLabel("Join with a code").fill(code);
  await bob.getByRole("button", { name: "Join" }).click();
  await expect(ann.getByText("Players (2/8)")).toBeVisible();

  await choose(ann.getByRole("button", { name: "1 min" }));
  for (const page of [ann, bob]) await checkLayout(page, "Lobby");
  await allReady(ann, bob);
  const grid = await annGrid;
  // After the 3-2-1 countdown, the grid.
  for (const page of [ann, bob]) await expect(page.getByRole("grid")).toBeVisible();
  for (const page of [ann, bob]) await checkLayout(page, "Round");

  const [first, second] = plainWords(grid);
  await send(ann, first);
  await expect(ann.getByRole("status")).toContainText(first.toUpperCase());
  // Bob's too slow for Ann's word, but gets his own.
  await send(bob, first);
  await expect(bob.getByRole("status")).toContainText(`Too slow! Ann called dibs on ${first.toUpperCase()}`);
  await send(bob, second);
  await expect(bob.getByRole("status")).toContainText(second.toUpperCase());
  // Ann takes the best word (no points shown until the reveal).
  await send(ann, grid.hidden);
  await expect(ann.getByRole("status")).toContainText("The best word!");

  // When the clock runs out, the reveal; the host skips it for everyone.
  await expect(ann.getByRole("button", { name: "Skip" })).toBeVisible({ timeout: 20_000 });
  for (const page of [ann, bob]) await checkLayout(page, "Reveal");
  await ann.getByRole("button", { name: "Skip" }).click();
  await expect(ann.getByRole("heading", { name: "You win! 🎉" })).toBeVisible();
  await expect(bob.getByRole("heading", { name: "Ann wins! 🎉" })).toBeVisible();
  await expect(ann.getByText(/You found the best word/)).toBeVisible();
  for (const page of [ann, bob]) await checkLayout(page, "Final");
  await expect(ann.getByRole("button", { name: "Play again" })).toBeVisible();
});

test("plays today's Daily to its results", async ({ page }) => {
  // The Daily's 2 minutes run in the browser, so the test moves its clock on.
  await page.clock.install();
  const started = page.waitForResponse((r) => /\/api\/dibs\/daily\/[\d-]+\/start$/.test(r.url()));
  await startDaily(page, "dibs");
  const { grid } = (await (await started).json()) as { grid: PublicGrid };
  await expect(page.getByRole("grid")).toBeVisible();

  const words = plainWords(grid).slice(0, 3);
  for (const word of words) {
    await send(page, word);
    await expect(page.getByRole("status")).toContainText(word.toUpperCase());
  }
  await send(page, "qqq");
  await expect(page.getByRole("status")).toContainText("isn't in our word list");
  await send(page, grid.hidden);
  await expect(page.getByRole("status")).toContainText("The best word! +20");

  await page.clock.runFor(125_000);
  await expect(page.getByText("Your words")).toBeVisible();
  await expect(page.getByText(/^4 words/)).toBeVisible();
  await expect(page.getByText(/First to play|Top \d+%/).first()).toBeVisible();
});

test("says it can't find a Dibs game at another game's id", async ({ page }) => {
  const crashes: string[] = [];
  page.on("pageerror", (e) => crashes.push(e.message));
  // What the server sends for a Her name game: a real game, with no list of players.
  await page.route("**/api/games/g_hername", (route) =>
    route.fulfill({ json: { id: "g_hername", gameType: "her-name", total: 3, rounds: [] } }),
  );
  await page.goto("/dibs/results/g_hername");
  await expect(page.getByText("Couldn't find that game.")).toBeVisible();
  expect(crashes).toEqual([]);
});

test("How to play opens from the ?, and a first visit has no record of games yet", async ({ page }) => {
  const stats = page.waitForResponse((r) => r.url().endsWith("/api/dibs/stats"));
  await page.goto("/dibs");
  await (await stats).finished();
  await expect(page.getByRole("button", { name: "Create a room" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Your games" })).toBeHidden();
  await page.getByRole("button", { name: "How to play" }).click();
  await expect(page.getByRole("dialog", { name: "How to play" })).toBeVisible();
  await checkLayout(page, "How to play");
  await page.getByRole("button", { name: "Got it" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
});
