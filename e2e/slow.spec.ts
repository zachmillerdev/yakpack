// Rooms on a slow connection: what you tap shows at once, before the room has answered, and is taken back (and you're
// told) if the room says no.
import { expect, type Page } from "@playwright/test";
import { newPlayer, test } from "./helpers";

/** Holds back everything a player's room sends until `release`, then what comes after goes straight through. */
async function slowRoom(page: Page) {
  let held: (() => void)[] | null = null;
  let refuse = false;
  let ignored = 0;
  await page.routeWebSocket(/\/api\/\w[\w-]*\/rooms\//, (ws) => {
    const server = ws.connectToServer();
    ws.onMessage((m) => {
      // As if the room had said no: it never hears the message, and the answer to it is made up.
      const msg = String(m).startsWith("{") ? (JSON.parse(String(m)) as { seq: number }) : null;
      if (!refuse || !msg) return server.send(m);
      ignored++;
      const no = () => ws.send(JSON.stringify({ type: "done", seq: msg.seq, ok: false }));
      if (held) held.push(no);
      else no();
    });
    server.onMessage((m) => {
      if (held) held.push(() => ws.send(m));
      else ws.send(m);
    });
  });
  return {
    hold: () => {
      held = [];
    },
    release: () => {
      const all = held ?? [];
      held = null;
      for (const send of all) send();
    },
    refuseAll: () => {
      refuse = true;
    },
    ignored: () => ignored,
  };
}

/** Ann's room, with everyone else in it: just enough to start. */
async function inRoom(game: string, ann: Page, ...others: Page[]) {
  await ann.goto(`/${game}`);
  await ann.getByRole("button", { name: "Create a room" }).click();
  await expect(ann).toHaveURL(/\?room=[A-Z]{4}$/);
  // Nobody can start alone.
  await expect(
    ann.getByText(others.length === 1 ? "Waiting for 1 more player" : `Waiting for ${others.length} more players`),
  ).toBeVisible();
  await expect(ann.getByRole("button", { name: "Start game" })).toBeDisabled();
  for (const other of others) await other.goto(ann.url());
  await expect(ann.getByText(`0 of ${others.length + 1} ready`)).toBeVisible();
}

for (const game of ["slice", "ballpark", "dibs", "offside", "betcha", "hivemind", "wildcard", "her-name"]) {
  test(`${game}: the lobby's buttons work before the room answers`, async ({ browser }) => {
    const ann = await newPlayer(browser);
    const bob = await newPlayer(browser);
    const room = await slowRoom(ann);
    const others = game === "hivemind" ? [bob, await newPlayer(browser)] : [bob]; // Hivemind needs three.
    await inRoom(game, ann, ...others);

    room.hold();
    // A setting: the last one of the first group.
    const group = ann.locator('[role="group"]').first().getByRole("button");
    const setting = (await group.last().getAttribute("aria-pressed")) === "true" ? group.first() : group.last();
    await setting.click();
    await expect(setting).toHaveAttribute("aria-pressed", "true", { timeout: 500 });
    await ann.getByRole("button", { name: "I'm ready" }).click();
    await expect(ann.getByRole("button", { name: "You're ready" })).toBeVisible({ timeout: 500 });
    // The room heard, and once its answers come nothing changes.
    await expect(bob.getByText(`1 of ${others.length + 1} ready`)).toBeVisible();
    room.release();
    await expect(setting).toHaveAttribute("aria-pressed", "true");
    await expect(ann.getByRole("button", { name: "You're ready" })).toBeVisible();
    await expect(ann.getByRole("alert")).toBeHidden();
  });
}

test("something the room refuses is taken back, and you're told", async ({ browser }) => {
  const ann = await newPlayer(browser);
  const bob = await newPlayer(browser);
  const room = await slowRoom(ann);
  await inRoom("wildcard", ann, bob);

  room.hold();
  room.refuseAll();
  await ann.getByRole("button", { name: "I'm ready" }).click();
  await expect(ann.getByRole("button", { name: "You're ready" })).toBeVisible({ timeout: 500 });
  await expect.poll(room.ignored).toBe(1);
  room.release();
  await expect(ann.getByRole("alert")).toHaveText("That didn't go through. Try again.");
  await expect(ann.getByRole("button", { name: "I'm ready" })).toBeVisible();
});

test("a locked-in guess shows before the room answers", async ({ browser }) => {
  const ann = await newPlayer(browser);
  const bob = await newPlayer(browser);
  const room = await slowRoom(ann);
  await inRoom("ballpark", ann, bob);
  for (const page of [ann, bob]) await page.getByRole("button", { name: "I'm ready" }).click();
  const box = ann.getByLabel("Your guess").or(ann.getByRole("combobox"));
  await expect(box).toBeVisible({ timeout: 10_000 });

  room.hold();
  if (await ann.getByRole("combobox").isVisible()) {
    await box.fill("a");
    await ann.getByRole("listbox").getByRole("option").first().click();
  } else await box.fill("12");
  await ann.getByRole("button", { name: "Lock it in" }).click();
  await expect(ann.getByText("Locked in:")).toBeVisible({ timeout: 500 });
  await expect(ann.getByText(/^Waiting on /)).toBeVisible();
  room.release();
  await expect(ann.getByText("Locked in:")).toBeVisible();
});

test("a bid passes the turn before the room answers, and the other player hears the same bid", async ({ browser }) => {
  const ann = await newPlayer(browser);
  const bob = await newPlayer(browser);
  const rooms = [await slowRoom(ann), await slowRoom(bob)];
  await inRoom("betcha", ann, bob);
  for (const page of [ann, bob]) await page.getByRole("button", { name: "I'm ready" }).click();
  // Whoever's first to bid.
  const bid = (page: Page) => page.getByRole("button", { name: "Betcha I can name 1", exact: true });
  await expect.poll(async () => (await bid(ann).isVisible()) || (await bid(bob).isVisible()), { timeout: 10_000 }).toBe(true);
  const first = (await bid(ann).isVisible()) ? 0 : 1;
  const [bidder, other] = first === 0 ? [ann, bob] : [bob, ann];

  rooms[first]!.hold();
  await bid(bidder).click();
  await expect(bid(bidder)).toBeHidden({ timeout: 500 });
  await expect(other.getByRole("button", { name: "Betcha I can name 2" })).toBeVisible();
  rooms[first]!.release();
  await expect(bid(bidder)).toBeHidden();
  await expect(bidder.getByRole("alert")).toBeHidden();
});

/** Connections that can die without saying so, as a phone's do: nothing gets through either way, but they still look open. */
async function dyingRoom(page: Page) {
  let made = 0;
  let dead = 0;
  await page.routeWebSocket(/\/api\/\w[\w-]*\/rooms\//, (ws) => {
    const server = ws.connectToServer();
    const n = ++made;
    ws.onMessage((m) => {
      if (n > dead) server.send(m);
    });
    server.onMessage((m) => {
      if (n > dead) ws.send(m);
    });
  });
  return {
    /** The one that's open now. The next works. */
    die: () => {
      dead = made;
    },
  };
}

test("a connection that dies is noticed within seconds, whether you tap something or only watch", async ({ browser }) => {
  const ann = await newPlayer(browser);
  const bob = await newPlayer(browser);
  const connections = [await dyingRoom(ann), await dyingRoom(bob)];
  await inRoom("ballpark", ann, bob);

  // Ann's tap still gets there.
  connections[0]!.die();
  await ann.getByRole("button", { name: "I'm ready" }).click();
  await expect(bob.getByText("1 of 2 ready")).toBeVisible({ timeout: 3500 });
  await expect(ann.getByRole("alert")).toBeHidden();

  // Bob isn't touching anything, and still hears what Ann does.
  connections[1]!.die();
  await ann.getByRole("button", { name: "You're ready" }).click();
  await expect(bob.getByText("0 of 2 ready")).toBeVisible({ timeout: 15_000 });
});
