// The pick list (OptionPicker) on a phone: a finger-sized tap anywhere on the list picks an option, even right at the
// top of the first one, where the phone moves a wide touch onto the box above, and on the list's padding.
import { expect } from "@playwright/test";
import { allReady, newPlayer, test } from "./helpers";

test("a finger-sized tap anywhere on the pick list picks the option there", async ({ page, context, browserName }, info) => {
  test.skip(info.project.name !== "phone" || browserName !== "chromium", "Touch only, and only Chrome can be sent a wide one");
  const cdp = await context.newCDPSession(page);
  const day = await page.request.get("/").then(async (r) => (await r.text()).match(/"day":"([\d-]+)"/)![1]);
  await page.goto(`/offside/daily/${day}`);
  const start = page.getByRole("button", { name: "Start" });
  if (await start.isVisible({ timeout: 3000 }).catch(() => false)) await start.click();
  const box = page.getByRole("combobox");

  const tap = async (where: (list: DOMRect, options: DOMRect[]) => [number, number, number]) => {
    await box.fill("");
    await box.fill("ma");
    const options = page.getByRole("listbox").getByRole("option");
    await expect(options.first()).toBeVisible();
    const list = await page.getByRole("listbox").evaluate((l) => l.getBoundingClientRect().toJSON() as DOMRect);
    const rects = await options.evaluateAll((els) => els.map((e) => e.getBoundingClientRect().toJSON() as DOMRect));
    const [x, y, nth] = where(list, rects);
    const name = await options.nth(nth).textContent();
    // A finger, not a point: about 30px across.
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y, radiusX: 15, radiusY: 15 }] });
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await expect(box).toHaveValue(name!);
    await expect(box).toBeFocused();
  };

  await tap((l) => [l.x + l.width / 2, l.y + 7, 0]); // the top of the first option
  await tap((_, o) => [o[2].x + o[2].width / 2, o[2].y + o[2].height / 2, 2]); // the middle of one
  await tap((l, o) => [l.x + l.width / 2, l.y + l.height - 2, o.length - 1]); // the padding under the last
  await tap((l, o) => [l.x + 2, o[1].y + o[1].height / 2, 1]); // the padding at its side
});

test("tapping Add keeps the box focused, so a phone's keyboard stays open for the next pick", async ({ page }, info) => {
  test.skip(info.project.name !== "phone", "Touch only");
  const day = await page.request.get("/").then(async (r) => (await r.text()).match(/"day":"([\d-]+)"/)![1]);
  await page.goto(`/offside/daily/${day}`);
  const start = page.getByRole("button", { name: "Start" });
  if (await start.isVisible({ timeout: 3000 }).catch(() => false)) await start.click();
  const box = page.getByRole("combobox");
  await box.fill("ma");
  await page.getByRole("listbox").getByRole("option").first().tap();
  await page.getByRole("button", { name: "Add" }).tap();
  await expect(page.getByPlaceholder(/2nd player/)).toBeFocused();
});

// Taking turns, the host's New category before the first guess can swap the list under a box you're typing in, to one
// with fewer matches than the row you'd arrowed down to. Categories and who starts are random, so the second player's
// browser is told it's their turn, and which list each category uses.
test("Enter still picks after the list changes to one with fewer matches", async ({ browser }) => {
  const ann = await newPlayer(browser);
  const bob = await newPlayer(browser);
  await bob.routeWebSocket(/\/api\//, (ws) => {
    const server = ws.connectToServer();
    server.onMessage((data) => {
      if (data === "pong") return ws.send(data); // the keep-alive, not JSON
      const msg = JSON.parse(String(data)) as {
        you: string;
        room?: { turn: string; category?: { list: string }; skipped?: string | null };
      };
      if (msg.room) msg.room.turn = msg.you;
      if (msg.room?.category) msg.room.category.list = msg.room.skipped ? "country" : "state";
      ws.send(JSON.stringify(msg));
    });
  });

  await ann.goto("/slice");
  await ann.getByLabel("Your name").fill("Ann");
  await ann.getByRole("button", { name: "Create a room" }).click();
  await expect(ann).toHaveURL(/\?room=[A-Z]{4}$/);
  await bob.goto("/slice");
  await bob.getByLabel("Your name").fill("Bob");
  await bob.getByLabel("Join with a code").fill(new URL(ann.url()).searchParams.get("room")!);
  await bob.getByRole("button", { name: "Join" }).click();
  await expect(ann.getByRole("heading", { name: "Players (2/8)" })).toBeVisible();
  await allReady(ann, bob);

  const box = bob.getByRole("combobox");
  const options = bob.getByRole("listbox").getByRole("option");
  await box.fill("new");
  await expect(options).toHaveCount(4); // the four New states
  for (let i = 0; i < 3; i++) await box.press("ArrowDown");

  await ann.getByRole("button", { name: "New category" }).click();
  await expect(options).toHaveCount(2); // New Zealand and Papua New Guinea
  await expect(options.first()).toHaveAttribute("aria-selected", "true");
  await box.press("Enter");
  await expect(box).toHaveValue("New Zealand");
});
