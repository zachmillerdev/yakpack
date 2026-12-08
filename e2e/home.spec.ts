// Yak Pack's home page, in a real browser: today's dailies come in the page itself (worker/previews.ts), so they show
// with it, without another trip to the server.
import { expect, test } from "@playwright/test";
import { startDaily } from "./helpers";

test("today's dailies show with the page, and come fresh within the app", async ({ page, request }) => {
  // Someone new: the page has the dailies, all to play, and is never kept by the browser.
  const res = await request.get("/");
  expect(res.headers()["cache-control"]).toBe("private, no-store");
  expect(res.headers()["etag"]).toBeUndefined();
  expect(await res.text()).toMatch(/<script id="page-data" type="application\/json">\{"day":"\d{4}-\d{2}-\d{2}","games":\[/);

  // A started daily shows as Continue as the page opens, without asking /api/daily.
  await startDaily(page, "ballpark");
  await expect(page.getByText("Question 1 of 5")).toBeVisible();
  let asked = 0;
  page.on("request", (r) => {
    if (new URL(r.url()).pathname === "/api/daily") asked++;
  });
  const ballpark = page.getByRole("link", { name: "Ballpark: Continue" });
  // (The start is saved just after it's answered, so the first look may be a moment early.)
  await expect(async () => {
    asked = 0;
    await page.goto("/");
    await expect(ballpark).toBeVisible({ timeout: 1000 });
  }).toPass();
  expect(asked).toBe(0);

  // Back to the home page within the app, it asks again: what the page came with may be out of date by then.
  await page.locator('a[href="/slice"]').click();
  await expect(page.getByRole("heading", { name: "Today's puzzles" })).toBeHidden();
  await page.goBack();
  await expect(ballpark).toBeVisible();
  expect(asked).toBe(1);
});

test("a built file that isn't there is a 404 that isn't kept", async ({ request }) => {
  const res = await request.get("/assets/missing-1234.js");
  expect(res.status()).toBe(404);
  expect(res.headers()["cache-control"]).toBe("no-store");
});
