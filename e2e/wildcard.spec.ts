// Wildcard, played in a real browser against the real Worker: today's Daily hand to its results, and a room with
// friends. Categories are random, so the tests read the animal list and answer from it.
import { expect, type Page } from "@playwright/test";
import file from "../src/games/wildcard/data/animals.json" with { type: "json" };
import { parseAnimals, type AnimalsFile } from "../src/games/wildcard/animals";
import { allReady, choose, leaveRoom, newPlayer, startDaily, test } from "./helpers";
import { checkLayout } from "./layout";

/** The animal list, as the browser loads it (imported here: it's too big for the browser's response cache). */
const animals = parseAnimals(file as unknown as AnimalsFile);

/** Types a guess and sends it. */
async function guess(page: Page, typed: string) {
  const box = page.getByRole("textbox", { name: /^An animal/ });
  await box.fill(typed);
  await page.getByRole("button", { name: "Lock in" }).click();
}

/** Starts today's Daily hand, and waits for its first round: only dealt once the animal list, 11 MB, is in and read. */
async function startHand(page: Page) {
  await startDaily(page, "wildcard");
  await expect(page.getByText("Round 1 of 5")).toBeVisible({ timeout: 30_000 });
}

/** The best-known animal in a category whose name, typed, counts for it, with its points. */
function answerFor(category: string, skip = 0): { name: string; points: number } {
  const fits = animals.topIn(category, 50).filter((a) => {
    const g = animals.judge(a.name, category);
    return g.result === "counted" && g.animal.id === a.id;
  });
  const found = fits[skip] ?? fits[0];
  if (!found) throw new Error(`No answer for ${category}`);
  const g = animals.judge(found.name, category);
  return { name: found.name, points: g.result === "counted" ? g.points : 0 };
}

/** Each round's category, as the room tells this page (the page shows only its title). */
function watchCategories(page: Page): string[] {
  const seen: string[] = [];
  page.on("websocket", (ws) =>
    ws.on("framereceived", ({ payload }) => {
      try {
        const m = JSON.parse(String(payload)) as { type: string; room?: { category: string | null; index: number } };
        if (m.type === "state" && m.room?.category) seen[m.room.index] = m.room.category;
      } catch {
        // (a pong)
      }
    }),
  );
  return seen;
}

test("two players play a room from the lobby to the final points", async ({ browser }) => {
  test.setTimeout(90_000);
  const ann = await newPlayer(browser);
  const bob = await newPlayer(browser);
  const categories = watchCategories(ann);

  await ann.goto("/wildcard");
  await ann.getByLabel("Your name").fill("Ann");
  await ann.getByRole("button", { name: "Create a room" }).click();
  await expect(ann).toHaveURL(/\?room=[A-Z]{4}$/);
  const code = new URL(ann.url()).searchParams.get("room")!;

  await bob.goto("/wildcard");
  await bob.getByLabel("Your name").fill("Bob");
  await bob.getByLabel("Join with a code").fill(code);
  await bob.getByRole("button", { name: "Join" }).click();
  await expect(bob.getByText("0 of 2 ready")).toBeVisible();
  await expect(ann.getByText("Players (2/8)")).toBeVisible();

  await choose(ann.getByRole("button", { name: "Unlimited" }));
  for (const page of [ann, bob]) await checkLayout(page, "Lobby");
  await allReady(ann, bob);

  for (let round = 1; round <= 5; round++) {
    for (const page of [ann, bob]) await expect(page.getByText(`Round ${round} of 5`).first()).toBeVisible();
    if (round === 1) for (const page of [ann, bob]) await checkLayout(page, "Round");
    const category = categories[round - 1];
    const mine = answerFor(category);
    await guess(ann, mine.name);
    // Locked in, and hidden: Bob sees only that Ann has answered.
    await expect(ann.getByText("Locked in", { exact: true })).toBeVisible();
    await expect(bob.getByText("1 of 2 locked in")).toBeVisible();
    if (round === 1) for (const page of [ann, bob]) await checkLayout(page, "Locked in");
    await guess(bob, answerFor(category, 1).name);
    // The reveal, then each player opens the standings, with everyone's answers; only the host moves on.
    for (const page of [ann, bob]) await expect(page.getByRole("button", { name: "See standings" })).toBeVisible();
    if (round === 1) for (const page of [ann, bob]) await checkLayout(page, "Reveal");
    for (const page of [ann, bob]) await page.getByRole("button", { name: "See standings" }).click();
    for (const page of [ann, bob]) await expect(page.getByText("Standings", { exact: true })).toBeVisible();
    // (Answers show in the standings on wider screens only: a phone has no room.)
    const shown = bob.getByRole("list").getByText(mine.name, { exact: true });
    if (bob.viewportSize()!.width > 520) await expect(shown).toBeVisible();
    else await expect(shown).toBeHidden();
    await expect(bob.getByText("Waiting for Ann…")).toBeVisible();
    if (round === 1) for (const page of [ann, bob]) await checkLayout(page, "Standings");
    await ann.getByRole("button", { name: round < 5 ? "Next round" : "See the winner" }).click();
  }

  for (const page of [ann, bob]) await expect(page.getByText("Final points")).toBeVisible();
  await expect(ann.getByText("Best answers")).toBeVisible();
  for (const page of [ann, bob]) await checkLayout(page, "Final");
  await expect(ann.getByRole("button", { name: "Play again" })).toBeVisible();
  await ann.getByRole("link", { name: "Every round and answer →" }).click();
  await expect(ann).toHaveURL(/\/wildcard\/results\//);
  await expect(ann.getByText("Bob").first()).toBeVisible();
});

test("once everyone else has left, the standings are skipped", async ({ browser }) => {
  const ann = await newPlayer(browser);
  const categories = watchCategories(ann);
  await ann.goto("/wildcard");
  await ann.getByLabel("Your name").fill("Ann");
  await ann.getByRole("button", { name: "Create a room" }).click();
  await expect(ann).toHaveURL(/\?room=[A-Z]{4}$/);
  const bob = await newPlayer(browser);
  await bob.goto(ann.url());
  await allReady(ann, bob);
  await expect(ann.getByText("Round 1 of 5").first()).toBeVisible();
  await leaveRoom(bob);
  // Nobody else to wait for: no table of who's locked in.
  await expect(ann.getByText("0 of 1 locked in")).toHaveCount(0);
  await guess(ann, answerFor(categories[0]).name);
  await ann.getByRole("button", { name: "Next round" }).click();
  await expect(ann.getByText("Round 2 of 5").first()).toBeVisible();
});

test("plays today's Daily hand to its results", async ({ page }) => {
  // Points land at once, instead of counting up each round (dailies.spec.ts waits for that).
  await page.emulateMedia({ reducedMotion: "reduce" });
  const started = page.waitForResponse((r) => /\/api\/wildcard\/daily\/[\d-]+\/start$/.test(r.url()));
  await startHand(page);
  const { categories } = (await (await started).json()) as { categories: string[] };
  expect(categories).toHaveLength(5);

  let total = 0;
  for (let round = 0; round < 5; round++) {
    if (round > 0) await page.getByRole("button", { name: "Next round" }).click();
    await expect(page.getByText(`Round ${round + 1} of 5`)).toBeVisible();
    const category = categories[round];

    // A guess that doesn't count costs nothing: the round's still on.
    await guess(page, "Qwzx qwzx");
    await expect(page.getByRole("status")).toContainText("Not an animal we know.");

    // The best-known animal in the category whose name, typed, counts for it.
    const answer = animals.topIn(category, 50).find((a) => {
      const g = animals.judge(a.name, category);
      return g.result === "counted" && g.animal.id === a.id;
    })!;
    expect(answer, category).toBeTruthy();
    const judged = animals.judge(answer.name, category);
    if (judged.result !== "counted") throw new Error(category);
    total += judged.points;
    await guess(page, answer.name);
    await expect(page.getByText(`+${judged.points}`).first()).toBeVisible();
    await expect(page.getByText(`${total} points so far`)).toBeVisible();
  }

  await page.getByRole("button", { name: "See your results" }).click();
  // Desktop and phone play the same day, so whoever finishes second gets a Top %.
  await expect(page.getByText(/First to play|Top \d+%/).first()).toBeVisible();
  await expect(page.getByText(`${total}`, { exact: true }).first()).toBeVisible();
  await expect(page.getByText("Your hand")).toBeVisible();

  // Every answer to each category, yours marked, with a search.
  await page.getByRole("link", { name: "See answers" }).click();
  await expect(page.getByRole("heading", { name: "Answers" })).toBeVisible();
  await expect(page.getByRole("tab")).toHaveCount(5);
  await expect(page.getByText("← you")).toBeVisible();
  await page.getByRole("searchbox", { name: "Search answers" }).fill("qwzx");
  await expect(page.getByText("No answers match")).toBeVisible();
  await page.getByRole("link", { name: "Results" }).click();
  await expect(page.getByText("Your hand")).toBeVisible();

  await page.goto("/wildcard");
  await expect(page.getByRole("link", { name: "See results" })).toBeVisible();
  // Your hand in a fan: the next card covers the end of the middle card's points, not the other way round.
  const points = page.locator('[class*="_held_"] > i:nth-child(3) [class*="_pts_"]');
  await expect(points).toBeVisible();
  const onTop = await points.evaluate((el) => {
    const box = el.getBoundingClientRect();
    const card = document.elementFromPoint(box.right - 6, box.top + box.height / 2)?.closest("i");
    return card ? [...card.parentElement!.children].indexOf(card) + 1 : 0;
  });
  expect(onTop).toBeGreaterThan(3);
});

test("a reload mid-round carries on where it was", async ({ page }) => {
  await startHand(page);
  await page.reload();
  await expect(page.getByText("Round 1 of 5")).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole("textbox", { name: /^An animal/ })).toBeVisible();
});

test("a long animal name stays in one piece on its card", async ({ page }) => {
  // The day's categories are random, so the first round is swapped for one with a long answer.
  await page.route(/\/api\/wildcard\/daily\/[\d-]+\/start$/, async (route) => {
    const res = await route.fetch();
    const body = (await res.json()) as { categories: string[] };
    await route.fulfill({ response: res, json: { ...body, categories: ["grassland-bird", ...body.categories.slice(1)] } });
  });
  await startHand(page);
  await guess(page, "secretary bird");

  const name = page.getByText("Secretarybird", { exact: true }).first();
  await expect(name).toBeVisible();
  const lines = () =>
    name.evaluate((el) => {
      const range = document.createRange();
      range.selectNodeContents(el);
      return new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size;
    });
  await expect.poll(lines).toBe(1);
});

test("a wildcard wakes the jungle, but not with reduced motion", async ({ page }) => {
  await page.route(/\/api\/wildcard\/daily\/[\d-]+\/start$/, async (route) => {
    const res = await route.fetch();
    const body = (await res.json()) as { categories: string[] };
    await route.fulfill({ response: res, json: { ...body, categories: ["grassland-bird", "songbird", ...body.categories.slice(2)] } });
  });
  const wildcardIn = (category: string) =>
    animals.answersIn(category)[4].find((a) => {
      const g = animals.judge(a.name, category);
      return g.result === "counted" && g.points === 100;
    })!.name;
  const jungle = page.locator("[data-jungle]");
  await startHand(page);
  await expect(jungle).toHaveAttribute("data-jungle", "asleep");
  await guess(page, wildcardIn("grassland-bird"));
  await expect(jungle).toHaveAttribute("data-jungle", "awake");
  await expect(jungle).toHaveAttribute("data-jungle", "asleep");

  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.getByRole("button", { name: "Next round" }).click();
  await guess(page, wildcardIn("songbird"));
  await expect(page.getByRole("button", { name: "Next round" })).toBeVisible();
  // Past when it would wake (FACE_AT in Hand.tsx).
  await page.waitForTimeout(1200);
  await expect(jungle).toHaveAttribute("data-jungle", "asleep");
});

test("the home screen fits a narrow phone", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto("/wildcard");
  await expect(page.getByRole("heading", { name: /^Daily hand #\d+/ })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
});
