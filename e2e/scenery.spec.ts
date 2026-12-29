// The place drawn behind some games' pages (lib/ui/Scenery.tsx): on a computer, and not on a phone. In a short window what's
// on the page reaches down to it, so checkLayout looks there for text that can't be read over it.
import { expect } from "@playwright/test";
import { newPlayer, test } from "./helpers";
import { checkLayout } from "./layout";

const GAMES = [
  { game: "offside", past: "past-lineups" },
  { game: "ballpark", past: "past-lineups" },
  { game: "her-name", past: "past-roll-calls" },
  { game: "slice", past: "old-pies" },
];

for (const { game, past } of GAMES)
  test(`${game}: its scenery is behind its pages on a computer, and text reads over it`, async ({ browser }) => {
    const phone = test.info().project.name === "phone";
    const page = await newPlayer(browser, phone ? {} : { viewport: { width: 1280, height: 620 } });
    const day = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Chicago" }).format(new Date());
    for (const path of ["", `/daily/${day}`, `/${past}`]) {
      await page.goto(`/${game}${path}`);
      await expect(page.locator("[data-scenery]").getByRole("button").first()).toBeVisible();
      const scenery = page.locator("[data-scenery] > [aria-hidden] > svg").first();
      await expect(scenery).toBeVisible({ visible: !phone });
      await checkLayout(page, `/${game}${path}`);
    }
  });
