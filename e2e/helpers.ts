// Shared by the end-to-end tests.
import { expect, test, type Browser, type Locator, type Page } from "@playwright/test";

let players = 0;
/**
 * A new player: their own browser session, as if on their own device. Each gets its own made-up IP address, since
 * rooms are rate-limited per IP (5 a minute) and every test comes from this machine.
 */
export async function newPlayer(browser: Browser): Promise<Page> {
  const ip = `10.${test.info().parallelIndex}.${Math.floor(++players / 250)}.${players % 250}`;
  const context = await browser.newContext({ ...test.info().project.use, extraHTTPHeaders: { "cf-connecting-ip": ip } });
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

/** Taps a lobby setting and waits until the room has it (it shows as picked once the room says so). */
export async function choose(setting: Locator) {
  await setting.click();
  await expect(setting).toHaveAttribute("aria-pressed", "true");
}
