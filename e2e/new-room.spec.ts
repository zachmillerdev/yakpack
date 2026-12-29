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
    const ready = page.waitForResponse("**/api/*/rooms/ready");
    await page.goto(path);
    const { code } = (await (await ready).json()) as { code: string };
    await page.getByRole("button", { name: "Create a room" }).click();
    await expect(page, path).toHaveURL(new RegExp(`room=${code}$`));
  }
});

test("a code that can't be got ready doesn't stop a room being made", async ({ page }) => {
  await page.route("**/api/*/rooms/ready", (route) => route.abort());
  await page.goto("/slice");
  await page.getByRole("button", { name: "Create a room" }).click();
  await expect(page).toHaveURL(/room=[A-Z]{4}$/);
});

test("opening the Game bar's sheet gets the room's code ready in the other games", async ({ page }) => {
  await page.goto("/slice");
  await page.getByRole("button", { name: "Create a room" }).click();
  await expect(page).toHaveURL(/room=[A-Z]{4}$/);
  const code = page.url().slice(-4);
  const ready = page.waitForRequest(`**/api/rooms/${code}`);
  await page.getByRole("button", { name: "Change", exact: true }).click();
  await ready;
  await page.getByRole("button", { name: "Dibs" }).click();
  await expect(page).toHaveURL(new RegExp(`/dibs\\?room=${code}$`));
});
