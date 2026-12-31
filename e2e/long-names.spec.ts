// Long names (up to 8 letters), on a small phone and a TV: nothing splits, sticks out of its box or runs off the screen.
import { expect, type Browser, type Page } from "@playwright/test";
import { allReady, newPlayer, test } from "./helpers";
import { checkLayout } from "./layout";

const NAMES = ["Samantha", "Jonathan", "Kimberly", "Maddison", "Mohammed", "Cameron", "Savannah", "Dominick"];
/** The widest letters there are. */
const WIDE = ["Wwmwmwwa", "Mwwmwmwb", "Wmmwwmwd", "Mmwwmmwc", "Wwwmmwwz", "Mwmwwmmk", "Wmwmwmwe", "Mwmmwwmf"];
const SMALL = { width: 360, height: 700 };

/** A room on a TV, with these players. The first is the host. */
async function fullRoom(browser: Browser, game: string, names: string[], beforeTv?: (tv: Page) => Promise<void>) {
  const tv = await newPlayer(browser, { viewport: { width: 1920, height: 1080 } });
  await beforeTv?.(tv);
  await tv.goto("/tv");
  await tv.getByRole("button", { name: game }).click();
  const code = (await tv.getByText(/^[A-Z]{4}$/).textContent())!;
  const phones: Page[] = [];
  for (const [i, name] of names.entries()) {
    const wide = test.info().project.name === "desktop";
    const page = await newPlayer(browser, wide ? undefined : { viewport: SMALL });
    phones.push(page);
    await page.goto(`/${game.toLowerCase().replace(" ", "-")}`);
    await page.getByLabel("Your name").fill(name);
    await page.getByLabel("Join with a code").fill(code);
    await page.getByRole("button", { name: "Join" }).click();
    await expect(page.getByText(`Players (${i + 1}/`)).toBeVisible();
  }
  await checkLayout(phones[0]!, `${game}'s lobby`);
  await checkLayout(tv, `${game}'s lobby on a TV`);
  return { tv, phones };
}

test("Betcha: the bidding, and betting on it", async ({ browser }) => {
  const { tv, phones } = await fullRoom(browser, "Betcha", WIDE.slice(0, 3));
  await allReady(...phones);
  const bid = (page: Page) => page.getByRole("button", { name: "Betcha I can name 1" });
  await expect.poll(async () => (await Promise.all(phones.map((p) => bid(p).isVisible()))).some(Boolean), { timeout: 10_000 }).toBe(true);
  for (const page of [...phones, tv]) await checkLayout(page, "Bidding");
  for (const page of phones) if (await bid(page).isVisible()) await bid(page).click();
  const prove = phones.map((p) => p.getByRole("button", { name: /^Prove it, / }));
  await expect.poll(async () => (await Promise.all(prove.map((b) => b.isVisible()))).some(Boolean)).toBe(true);
  for (const button of prove) if (await button.isVisible()) await button.click();
  const better = phones.map((p) => p.getByRole("button", { name: "No bet" }));
  await expect.poll(async () => (await Promise.all(better.map((b) => b.isVisible()))).some(Boolean)).toBe(true);
  for (const [i, button] of better.entries()) if (await button.isVisible()) await checkLayout(phones[i]!, "Betting");
});

test("Dibs: everyone's words so far on a TV", async ({ browser }) => {
  test.setTimeout(60_000);
  const { tv, phones } = await fullRoom(browser, "Dibs", WIDE);
  await allReady(...phones);
  const counts = tv.getByRole("list", { name: "Words so far" });
  await expect(counts).toBeVisible({ timeout: 10_000 });
  // (At once: a round's only 3 seconds here.)
  const right = await counts.getByRole("listitem").evaluateAll((all) => Math.max(...all.map((li) => li.getBoundingClientRect().right)));
  expect(right).toBeLessThan(1920);
});

test("Wildcard: names under the cards on a TV", async ({ browser }) => {
  test.setTimeout(60_000);
  const { tv, phones } = await fullRoom(browser, "Wildcard", NAMES);
  await allReady(...phones);
  await expect(tv.getByText("0 of 8 locked in")).toBeVisible({ timeout: 15_000 });
  for (const name of NAMES)
    expect(await tv.getByText(name, { exact: true }).evaluate((el) => el.scrollWidth <= el.clientWidth), `${name} is whole`).toBe(true);
});

test("Her name: eight flowers on a TV", async ({ browser }) => {
  test.setTimeout(60_000);
  // What the TV's told, to show it a reveal and an end without playing five rounds.
  type State = { type: string; room: { players: { id: string }[] } };
  let state: State | undefined;
  let tell: (message: object) => void = () => {};
  const { tv, phones } = await fullRoom(browser, "Her name", WIDE, (page) =>
    page.routeWebSocket(/\/api\//, (ws) => {
      tell = (message) => ws.send(JSON.stringify(message));
      ws.connectToServer().onMessage((message) => {
        if (String(message).startsWith('{"type":"state"')) state = JSON.parse(String(message)) as State;
        ws.send(message);
      });
    }),
  );
  await allReady(...phones);
  await expect(tv.getByRole("timer")).toBeVisible({ timeout: 15_000 });
  const names = await tv.getByRole("listitem").evaluateAll((all) => all.map((li) => li.firstElementChild!.getBoundingClientRect()));
  expect(names).toHaveLength(8);
  for (const [i, box] of names.entries()) if (i) expect(box.left, `name ${i + 1}`).toBeGreaterThanOrEqual(names[i - 1]!.right);
  await checkLayout(tv, "A round on a TV");
  await checkLayout(phones[0]!, "A round");

  // Everyone names someone with a title, for the most there is: their own names stay on the screen.
  const named = { woman: 1, name: "Princess Maria-Olympia of Greece and Denmark", points: 100 };
  const { players } = state!.room;
  const show = (room: object) => tell({ ...state, room: { ...state!.room, ...room } });
  show({
    phase: "reveal",
    players: players.map((p) => ({ ...p, score: 100 })),
    answers: players.map((p) => ({ playerId: p.id, named })),
  });
  await expect(tv.getByText(named.name)).toHaveCount(8);
  await tv.waitForTimeout(1000); // The flowers grow.
  const bottom = (all: Element[]) => Math.max(...all.map((el) => el.getBoundingClientRect().bottom));
  const height = tv.viewportSize()!.height;
  for (const who of WIDE) expect(await tv.getByText(who, { exact: true }).evaluateAll(bottom), who).toBeLessThan(height);
  await checkLayout(tv, "A reveal on a TV");

  // The end: all eight are over the line about who's ready.
  show({
    phase: "over",
    ready: { ready: [], waiting: players.map((p) => p.id), min: 2, startsAt: null },
    best: players.slice(0, 3).map((p) => ({ ...named, playerIds: [p.id], category: "royalty" })),
  });
  await expect(tv.getByText("Final points")).toBeVisible();
  const line = (await tv.getByText(/of 8 ready/).boundingBox())!;
  expect(await tv.locator("ol").getByRole("listitem").evaluateAll(bottom)).toBeLessThan(line.y);
  await checkLayout(tv, "The end on a TV");
});
