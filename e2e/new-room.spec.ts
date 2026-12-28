// Making a room when the server can't be reached.
import { expect } from "@playwright/test";
import { test } from "./helpers";

test("a room that can't be made says so in plain words", async ({ page }) => {
  await page.route("**/api/*/rooms", (route) => route.abort());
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
