// The pick list (OptionPicker) on a phone: a finger-sized tap anywhere on the list picks an option, even right at the
// top of the first one, where the phone moves a wide touch onto the box above, and on the list's padding.
import { expect } from "@playwright/test";
import { test } from "./helpers";

test("a finger-sized tap anywhere on the pick list picks the option there", async ({ page, context }, info) => {
  test.skip(info.project.name !== "phone", "Touch only");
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
