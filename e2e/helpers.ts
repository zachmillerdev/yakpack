// Shared by the end-to-end tests.
import { expect, test as base, type Browser, type Locator, type Page } from "@playwright/test";

let visitors = 0;
/**
 * A made-up IP address for each new visitor. The site limits new guests (20 a minute) and rooms (5 a minute) per IP, and
 * every test comes from this machine.
 */
const ownAddress = () => {
  visitors++;
  return { "cf-connecting-ip": `10.${base.info().parallelIndex}.${Math.floor(visitors / 250)}.${visitors % 250}` };
};

/** Playwright's `test`, with its `page` and `request` coming from their own address. Every spec uses this one. */
export const test = base.extend({
  // eslint-disable-next-line no-empty-pattern -- Playwright needs the braces.
  extraHTTPHeaders: async ({}, provide) => provide(ownAddress()),
});

/** A new player: their own browser session, as if on their own device. */
export async function newPlayer(browser: Browser): Promise<Page> {
  const context = await browser.newContext({ ...test.info().project.use, extraHTTPHeaders: ownAddress() });
  return context.newPage();
}

/** Picks the `nth` suggestion (counting round) after typing a letter into a pick-from-a-list box. */
export async function pickFromList(page: Page, box: Locator, nth = 0) {
  await box.fill("a", { timeout: 3000 });
  const options = page.getByRole("listbox").getByRole("option");
  await expect(options.first()).toBeVisible();
  await options.nth(nth % Math.max(1, await options.count())).click({ timeout: 3000 });
}

/** Today's Daily from a game's page, past How it works (shown before your first one). */
export async function startDaily(page: Page, game: string) {
  await page.goto(`/${game}`);
  await page.getByRole("link", { name: "Play" }).click();
  await expect(page).toHaveURL(new RegExp(`/${game}/daily/\\d{4}-\\d{2}-\\d{2}$`));
  await page.getByRole("button", { name: "Start" }).click();
}

/** At a round's end: says `guess`, which didn't count, should have (lib/ui/Disputes.tsx), and sees it's been sent. */
export async function dispute(page: Page, guess: string) {
  const asked = page.getByRole("group", { name: "Guesses that didn't count" });
  const tap = asked.getByRole("button", { name: guess });
  await tap.click();
  await expect(asked.getByText("Thanks! We'll check it.")).toBeVisible();
  await expect(tap).toBeDisabled();
}

/** Taps a lobby setting and waits until the room has it (it shows as picked once the room says so). */
export async function choose(setting: Locator) {
  await setting.click();
  await expect(setting).toHaveAttribute("aria-pressed", "true");
}
