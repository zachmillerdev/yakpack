// Making a room when the server can't be reached.
import { expect } from "@playwright/test";
import { test } from "./helpers";

test("a room that can't be made says so in plain words", async ({ page }) => {
  await page.route(/\/api\/[\w-]+\/rooms(\?|$)/, (route) => route.abort());
  for (const [path, button] of [
    ["/", "Create a room"],
    ["/slice", "Create a room"],
    ["/ballpark", "Create a room"],
    ["/dibs", "Create a room"],
    ["/tv", "Slice"],
  ]) {
    await page.goto(path);
    await page.getByRole("button", { name: button }).click();
    await expect(page.getByRole("alert"), path).toHaveText("Couldn't create a room right now. Try again in a moment.");
  }
});

test("a page with Create a room gets a code ready, and the room has that code", async ({ page }) => {
  for (const path of ["/", "/slice", "/ballpark", "/wildcard"]) {
    const ready = page.waitForResponse("**/api/rooms/ready");
    await page.goto(path);
    const { code } = (await (await ready).json()) as { code: string };
    await page.getByRole("button", { name: "Create a room" }).click();
    await expect(page, path).toHaveURL(new RegExp(`room=${code}$`));
  }
});

test("a code that can't be got ready doesn't stop a room being made", async ({ page }) => {
  await page.route("**/api/rooms/ready", (route) => route.abort());
  await page.goto("/slice");
  await page.getByRole("button", { name: "Create a room" }).click();
  await expect(page).toHaveURL(/room=[A-Z]{4}$/);
});

test("switching games keeps the room and everyone in it, and goes back again", async ({ page, browser }) => {
  await page.goto("/slice");
  await page.getByRole("button", { name: "Create a room" }).click();
  await expect(page).toHaveURL(/room=[A-Z]{4}$/);
  const code = page.url().slice(-4);
  const friend = await (await browser.newContext()).newPage();
  await friend.goto(`/slice?room=${code}`);
  for (const [game, name] of [
    ["dibs", "Dibs"],
    ["betcha", "Betcha"],
    ["slice", "Slice"],
  ] as const) {
    await page.getByRole("button", { name: "Change", exact: true }).click();
    await page.getByRole("dialog").getByRole("button", { name }).click();
    for (const p of [page, friend]) {
      await expect(p).toHaveURL(new RegExp(`/${game}\\?room=${code}$`));
      await expect(p.getByRole("button", { name: "I'm ready" })).toBeEnabled();
    }
    // Still the host, and the only one with Change.
    await expect(page.getByRole("button", { name: "Change", exact: true })).toBeVisible();
    await expect(friend.getByRole("button", { name: "Change", exact: true })).toHaveCount(0);
  }
  // An old invite, to a game the room's no longer on.
  await friend.goto(`/dibs?room=${code}`);
  await expect(friend).toHaveURL(new RegExp(`/slice\\?room=${code}$`));
  await friend.context().close();
});
