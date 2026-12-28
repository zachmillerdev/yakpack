// Results pages whose game doesn't come.
import { expect } from "@playwright/test";
import { test } from "./helpers";

test("a results page tells a missing game from a dropped connection", async ({ page }) => {
  const games = ["dibs", "her-name", "offside", "wildcard"];
  for (const game of games) {
    await page.goto(`/${game}/results/nobody`);
    await expect(page.getByText(/^Couldn't find that (game|roll call)\.$/), game).toBeVisible();
  }
  await page.route("**/api/games/*", (route) => route.abort());
  for (const game of games) {
    await page.goto(`/${game}/results/nobody`);
    await expect(page.getByText(/^Couldn't load that (game|roll call)\. Try again in a moment\.$/), game).toBeVisible();
  }
});
