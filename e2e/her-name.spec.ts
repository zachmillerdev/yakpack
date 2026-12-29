// Her name, played in a real browser against the real Worker: today's Daily roll call to its results, and Name them
// all, whose list is saved and still there after a reload. There are no rooms. Categories are random, so the tests
// read the list of women the browser loads and name women from it.
import { expect, type Page, type Response } from "@playwright/test";
import { normalizeName, type WomenFile } from "../src/games/her-name/women";
import { startDaily, test } from "./helpers";
import { checkLayout } from "./layout";

interface List {
  /** Women's names, most read first, left out where an earlier woman has the same name (typing it means her). */
  names: (string | null)[];
  /** Each category's women, by rank. */
  categories: Map<string, number[]>;
}

/** The list of women, from the browser's own download of it. */
async function listFrom(response: Promise<Response>): Promise<List> {
  const file = (await (await response).json()) as WomenFile;
  const seen = new Set<string>();
  const names = file.women.map(([, name]) => {
    const key = normalizeName(name);
    if (seen.has(key)) return null;
    seen.add(key);
    return name;
  });
  const categories = new Map<string, number[]>();
  for (const [id, gaps] of Object.entries(file.categories)) {
    let rank = 0;
    categories.set(
      id,
      gaps.map((g, i) => (rank = i ? rank + g : g)),
    );
  }
  return { names, categories };
}

const womenLoaded = (page: Page) => listFrom(page.waitForResponse((r) => /women[^/]*\.json$/.test(new URL(r.url()).pathname)));

/** Types a name and sends it. */
async function name(page: Page, typed: string) {
  const box = page.getByRole("textbox", { name: /^Name a woman/ });
  await box.fill(typed);
  await box.press("Enter");
}

test("plays today's Daily roll call to its results", async ({ page }) => {
  const list = womenLoaded(page);
  const started = page.waitForResponse((r) => /\/api\/her-name\/daily\/[\d-]+\/start$/.test(r.url()));
  await startDaily(page, "her-name");
  const { categories } = (await (await started).json()) as { categories: string[] };
  const { names, categories: members } = await list;
  expect(categories).toHaveLength(3);

  for (let round = 0; round < 3; round++) {
    if (round > 0) await page.getByRole("button", { name: `Start round ${round + 1}` }).click();
    await expect(page.getByText(`Round ${round + 1} of 3`)).toBeVisible();
    const inCategory = new Set(members.get(categories[round]));
    const [first, second] = [...inCategory].map((rank) => names[rank]).filter((n): n is string => !!n);
    const outsider = names.find((n, rank) => n && !inCategory.has(rank))!;

    await name(page, first);
    await name(page, second);
    const status = page.getByRole("status");
    await name(page, first);
    await expect(status).toContainText(`${first} is already on your list`);
    await name(page, outsider);
    await expect(status).toContainText(`${outsider} isn't on the list.`);
    await name(page, "Qwzx Qwzx");
    await expect(status).toContainText("No one on our list goes by");
    for (const n of [first, second]) await expect(page.getByRole("listitem").filter({ hasText: n })).toBeVisible();

    await page.getByRole("button", { name: "Give up" }).click();
    await expect(page.getByText("Round over")).toBeVisible();
    await expect(page.getByText(/^2 named · /)).toBeVisible();
  }

  // The round stays up until the results are here, however long they take.
  let show = () => {};
  const held = new Promise<void>((ok) => (show = ok));
  await page.route(/\/api\/her-name\/daily\/[\d-]+\/results/, async (route) => {
    await held;
    await route.continue();
  });
  const asked = page.waitForRequest(/\/api\/her-name\/daily\/[\d-]+\/results/);
  await page.getByRole("button", { name: "See your results" }).click();
  await asked;
  await expect(page.getByText("Round over")).toBeVisible();
  await expect(page.getByRole("button", { name: "See your results" })).toBeDisabled();
  show();
  // Desktop and phone play the same day, so whoever finishes second gets a Top %.
  await expect(page.getByText(/First to play|Top \d+%/).first()).toBeVisible();
  await page.goto("/her-name");
  await expect(page.getByRole("link", { name: "See results" })).toBeVisible();
});

test("a page older than one of the day's categories reloads, then saves the rounds it knows, trying twice", async ({ page }) => {
  // One category swapped for one this page can't know, as if it were added after the page opened.
  let starts = 0;
  await page.route(/\/api\/her-name\/daily\/[\d-]+\/start$/, async (route) => {
    starts++;
    const res = await route.fetch();
    const { categories } = (await res.json()) as { categories: string[] };
    await route.fulfill({ response: res, json: { categories: [categories[0], "from-a-newer-version", categories[2]] } });
  });
  // The first save's connection drops: it's tried again without asking.
  let saves = 0;
  await page.route(/\/api\/her-name\/daily\/[\d-]+\/finish$/, (route) => (saves++ ? route.continue() : route.abort("connectionreset")));
  const finished = page.waitForResponse((r) => /\/api\/her-name\/daily\/[\d-]+\/finish$/.test(r.url()));
  await startDaily(page, "her-name");
  // It reloaded once for a newer version; the second time, it plays the two it knows.
  await expect(page.getByText("Round 1 of 2")).toBeVisible();
  expect(starts).toBe(2);
  for (let round = 0; round < 2; round++) {
    if (round > 0) await page.getByRole("button", { name: "Start round 2" }).click();
    await page.getByRole("button", { name: "Give up" }).click();
    await expect(page.getByText("Round over")).toBeVisible();
  }
  expect((await finished).status()).toBe(200);
  expect(saves).toBe(2);
  await page.getByRole("button", { name: "See your results" }).click();
  await expect(page.getByText(/First to play|Top \d+%/).first()).toBeVisible();
});

test("names women in Name them all, and the list is still there after a reload", async ({ page }) => {
  const list = womenLoaded(page);
  await page.goto("/her-name");
  await page.getByRole("link", { name: "Start your list" }).click();
  const { names } = await list;
  const picked = names.filter((n): n is string => !!n).slice(0, 3);

  for (const n of picked) await name(page, n);
  await expect(page.getByRole("button", { name: "All 3" })).toBeVisible();
  await name(page, picked[0]);
  await expect(page.getByRole("status")).toContainText(`${picked[0]} is already on your list`);

  // Saved every few seconds: wait until nothing's waiting in the browser, then come back.
  await expect.poll(() => page.evaluate(() => localStorage.getItem("her-name-pending-v1")), { timeout: 10_000 }).toBeNull();
  await page.goto("/her-name");
  await expect(page.getByRole("link", { name: "Keep going" })).toBeVisible();
  await page.getByRole("link", { name: "Keep going" }).click();
  for (const n of picked) await expect(page.getByRole("listitem").filter({ hasText: n })).toBeVisible();
});

test("a very long wrong guess stays on the screen", async ({ page }) => {
  await page.goto("/her-name/all");
  await name(page, "Q".repeat(200));
  const status = page.getByRole("status");
  await expect(status).toContainText(/goes by “Q+…”/);
  // The message ends inside its own box, and the page doesn't scroll sideways.
  expect(await status.evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
  // Still in the box, to fix.
  await expect(page.getByRole("textbox", { name: /^Name a woman/ })).toHaveValue("Q".repeat(200));
});

test("How to play opens from the ?", async ({ page }) => {
  await page.goto("/her-name");
  await page.getByRole("button", { name: "How to play" }).click();
  await expect(page.getByRole("dialog", { name: "How to play" })).toBeVisible();
  await checkLayout(page, "How to play");
  await page.getByRole("button", { name: "Got it" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
});
