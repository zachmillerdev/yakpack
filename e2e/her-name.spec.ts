// Her name, played in a real browser against the real Worker: today's Daily roll call to its results, and Name them
// all, whose list is saved and still there after a reload. There are no rooms. Categories are random, so the tests
// read the list of women the browser loads and name women from it.
import { expect, type Page, type Response } from "@playwright/test";
import { TIERS, tierOf, type TierIndex } from "../src/games/her-name/settings";
import { normalizeName, type WomenFile } from "../src/games/her-name/women";
import { startDaily, test } from "./helpers";
import { checkLayout } from "./layout";

interface List {
  /** Women's names, most read first, left out where an earlier woman has the same name (typing it means her). */
  names: (string | null)[];
  /** Each category's women, by rank. */
  categories: Map<string, number[]>;
  /** What the woman at a rank scores in a category. */
  points: (category: string, rank: number) => number;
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
  const points = (category: string, rank: number) => {
    const grade = file.grades?.[category]?.[categories.get(category)!.indexOf(rank)];
    return TIERS[grade ? (Number(grade) as TierIndex) : tierOf(rank)].points;
  };
  return { names, categories, points };
}

const womenLoaded = (page: Page) => listFrom(page.waitForResponse((r) => /women[^/]*\.json$/.test(new URL(r.url()).pathname)));

/** Types a name and sends it. */
async function name(page: Page, typed: string) {
  const box = page.getByRole("textbox", { name: /^Name a woman/ });
  await box.fill(typed);
  await box.press("Enter");
}

test("plays today's Daily roll call to its results", async ({ page, browser }) => {
  const list = womenLoaded(page);
  const started = page.waitForResponse((r) => /\/api\/her-name\/daily\/[\d-]+\/start$/.test(r.url()));
  await startDaily(page, "her-name");
  const { categories } = (await (await started).json()) as { categories: string[] };
  const { names, categories: members, points } = await list;
  expect(categories).toHaveLength(5);

  let total = 0;
  for (let round = 0; round < 5; round++) {
    if (round > 0) await page.getByRole("button", { name: "Next round" }).click();
    await expect(page.getByText(`Round ${round + 1} of 5`)).toBeVisible();
    // The last round goes without an answer.
    if (round === 4) {
      await page.getByRole("button", { name: "Give up" }).click();
      await expect(page.getByRole("heading", { name: "No answer" })).toBeVisible();
    } else {
      const inCategory = new Set(members.get(categories[round]));
      const rank = [...inCategory].find((r) => names[r])!;
      const outsider = names.find((n, r) => n && !inCategory.has(r))!;
      const status = page.getByRole("status");
      // Wrong guesses cost nothing.
      await name(page, outsider);
      await expect(status).toContainText(`${outsider} isn't on the list.`);
      await name(page, "Qwzx Qwzx");
      await expect(status).toContainText("No one on our list goes by");
      if (round === 0) await checkLayout(page, "A round");
      // The first who counts ends the round.
      await name(page, names[rank]!);
      await expect(page.getByRole("heading", { name: names[rank]! })).toBeVisible();
      total += points(categories[round], rank);
      // Her points show once the badge has climbed to them.
      await expect(page.getByText(`${total} points so far`)).toBeVisible();
      if (round === 0) await checkLayout(page, "A round's answer");
    }
    await expect(page.getByText(`${total} points so far`)).toBeVisible();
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
  await expect(page.getByText(`${total} points so far`)).toBeVisible();
  await expect(page.getByRole("button", { name: "See your results" })).toBeDisabled();
  show();
  // Desktop and phone play the same day, so whoever finishes second gets a Top %.
  await expect(page.getByText(/First to play|Top \d+%/).first()).toBeVisible();
  await page.getByRole("link", { name: "Your answers" }).click();
  await expect(page.getByText("No answer", { exact: true })).toBeVisible();
  await checkLayout(page, "Your answers");

  // Everyone who counted in round 1, with a search.
  const all = [...members.get(categories[0])!];
  await page
    .getByRole("button", { name: /^All [\d,]+ answers/ })
    .first()
    .click();
  const sheet = page.getByRole("dialog");
  await expect(sheet.getByRole("searchbox")).toHaveAttribute("placeholder", `Search ${all.length.toLocaleString("en-US")} answers`);
  await checkLayout(page, "All the answers");
  const someone = names[all.find((r) => names[r])!]!;
  await sheet.getByRole("searchbox").fill(someone.toUpperCase());
  await expect(sheet.getByRole("listitem").filter({ hasText: someone }).first()).toBeVisible();
  await sheet.getByRole("searchbox").fill("Qwzx Qwzx");
  await expect(sheet.getByText("No answer by that name.")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(sheet).toBeHidden();

  // Someone who hasn't played that day gets no answers from the link.
  const friend = await (await browser.newContext()).newPage();
  await friend.goto(page.url());
  await expect(friend.getByText("Someone's roll call. Can you beat it?")).toBeVisible();
  await expect(friend.getByText("Round 5")).toBeVisible();
  await expect(friend.getByRole("button", { name: /answers/ })).toHaveCount(0);
  await friend.context().close();

  await page.goto("/her-name");
  await expect(page.getByRole("link", { name: "See results" })).toBeVisible();
});

test("a roll call begun when you named several a round carries on, each round's least known counting", async ({ page }) => {
  const list = womenLoaded(page);
  const started = page.waitForResponse((r) => /\/api\/her-name\/daily\/[\d-]+\/start$/.test(r.url()));
  await startDaily(page, "her-name");
  const { categories } = (await (await started).json()) as { categories: string[] };
  const { categories: members, points } = await list;
  const ranks = members.get(categories[0])!;
  const ids = (
    (await (
      await page.request.get(
        await page.evaluate(() => performance.getEntriesByType("resource").find((r) => /women[^/]*\.json$/.test(r.name))!.name),
      )
    ).json()) as WomenFile
  ).women;
  // As the old page left it: two named in round 1, and round 2's clock running.
  const named = [[ids[ranks[60]][0], ids[ranks[0]][0]], [], [], [], []];
  await page.evaluate(
    ([categories, named]) => {
      const key = Object.keys(localStorage).find((k) => k.startsWith("her-name-roll-call-"))!;
      localStorage.setItem(
        key,
        JSON.stringify({ categories, round: 1, phase: "play", endsAt: Date.now() + 100_000, gaveUp: false, named }),
      );
    },
    [categories, named] as const,
  );
  await page.reload();
  await expect(page.getByText("Round 2 of 5")).toBeVisible();
  await page.getByRole("button", { name: "Give up" }).click();
  await expect(page.getByText(`${points(categories[0], ranks[60])} points so far`)).toBeVisible();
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
    if (round > 0) await page.getByRole("button", { name: "Next round" }).click();
    await page.getByRole("button", { name: "Give up" }).click();
    await expect(page.getByRole("heading", { name: "No answer" })).toBeVisible();
  }
  expect((await finished).status()).toBe(200);
  expect(saves).toBe(2);
  await page.getByRole("button", { name: "See your results" }).click();
  await expect(page.getByText(/First to play|Top \d+%/).first()).toBeVisible();
});

test("names women in Name them all, and the list is still there after a reload", async ({ page }) => {
  const list = womenLoaded(page);
  await page.goto("/her-name");
  await expect(page.getByText(/^List every famous woman/)).toBeVisible();
  await checkLayout(page, "Home, before a list");
  await page.getByRole("link", { name: "Start your list" }).click();
  const { names } = await list;
  const picked = names.filter((n): n is string => !!n).slice(0, 3);

  for (const n of picked) await name(page, n);
  await expect(page.getByRole("button", { name: "All 3" })).toBeVisible();
  await expect(page.getByText(/^#\d+ (of \d+|· Top \d+%)$/)).toBeVisible();
  await checkLayout(page, "Name them all");
  await name(page, picked[0]);
  await expect(page.getByRole("status")).toContainText(`${picked[0]} is already on your list`);

  // Saved every few seconds: wait until nothing's waiting in the browser, then come back.
  await expect.poll(() => page.evaluate(() => localStorage.getItem("her-name-pending-v1")), { timeout: 10_000 }).toBeNull();
  await page.goto("/her-name");
  await expect(page.getByRole("link", { name: "Keep going" })).toBeVisible();
  await expect(page.getByText(/^of \d+ players?$/)).toBeVisible();
  await checkLayout(page, "Home, with a list");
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
