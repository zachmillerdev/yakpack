// Shared by the end-to-end tests.
import { expect, test as base, type Browser, type BrowserContextOptions, type Locator, type Page } from "@playwright/test";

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
export async function newPlayer(browser: Browser, options?: BrowserContextOptions): Promise<Page> {
  const context = await browser.newContext({ ...test.info().project.use, ...options, extraHTTPHeaders: ownAddress() });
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

/** Everyone says they're ready, so the game starts (after a 3-2-1). */
export async function allReady(...players: Page[]) {
  for (const [i, page] of players.entries()) {
    await expect(page.getByText(`${i} of ${players.length} ready`)).toBeVisible();
    await page.getByRole("button", { name: "I'm ready" }).click();
  }
}

/** Leaves the room. The button ignores taps just after it moves (LeaveRoom.tsx), like when a game's just started. */
export async function leaveRoom(page: Page) {
  const leave = page.getByRole("button", { name: "Leave room" });
  await expect(async () => {
    if (await leave.isVisible()) await leave.click({ timeout: 1000 });
    await expect(leave).toBeHidden({ timeout: 500 });
  }).toPass();
}

/** Taps a lobby setting. It shows as picked at once, on its way to the room (what this player does next gets there after it). */
export async function choose(setting: Locator) {
  await setting.click();
  await expect(setting).toHaveAttribute("aria-pressed", "true");
}

/**
 * Does to the page what a browser's translator (Chrome's Google Translate) does: swaps each piece of text for a <font>
 * holding it, so the text React is keeping track of is no longer where it left it. Call before going to the page.
 */
export async function translatePage(page: Page) {
  await page.addInitScript(() => {
    const swap = (root: Node) => {
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      const texts: Text[] = root instanceof Text ? [root] : [];
      while (walker.nextNode()) texts.push(walker.currentNode as Text);
      for (const text of texts) {
        const parent = text.parentElement;
        if (!parent || !text.data.trim() || parent.closest("font, script, style, svg")) continue;
        const font = document.createElement("font");
        font.textContent = text.data;
        parent.replaceChild(font, text);
      }
    };
    new MutationObserver((changes) => {
      for (const change of changes) change.addedNodes.forEach(swap);
    }).observe(document, { childList: true, subtree: true });
  });
}
