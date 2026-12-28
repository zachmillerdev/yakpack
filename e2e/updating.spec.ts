// A page whose code doesn't load, as just after a deploy: "Updating…", which keeps trying (src/pages/Updating.tsx).
import { expect, type Page } from "@playwright/test";
import { test } from "./helpers";
import { checkLayout } from "./layout";

/** Hivemind's code isn't there, until you call what this returns. */
async function missing(page: Page) {
  let there = false;
  await page.route("**/assets/Hivemind-*.js", (route) => (there ? route.continue() : route.fulfill({ status: 404, body: "Not found" })));
  return () => {
    there = true;
  };
}

test("a room whose code isn't there yet says it's updating, then opens by itself", async ({ page }) => {
  await page.goto("/hivemind");
  await page.getByRole("button", { name: "Create a room" }).click();
  await expect(page.getByRole("button", { name: "Leave room" })).toBeVisible();
  const room = page.url();
  const deployed = await missing(page);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Updating…" })).toBeVisible();
  await checkLayout(page, "Updating");
  deployed();
  await expect(page.getByRole("button", { name: "Leave room" })).toBeVisible({ timeout: 15_000 });
  expect(page.url()).toBe(room);
});

test("a page that never loads stops trying, and Reload still works", async ({ page }) => {
  const reports: string[] = [];
  page.on("request", (r) => {
    if (r.url().endsWith("/api/errors")) reports.push(r.postData() ?? "");
  });
  await page.clock.install();
  const deployed = await missing(page);
  await page.goto("/hivemind");
  for (const seconds of [3, 5, 10]) {
    await expect(page.getByRole("button", { name: "Reload now" })).toBeVisible();
    expect(reports).toEqual([]);
    const loaded = page.waitForEvent("load");
    await page.clock.runFor(seconds * 1000);
    await loaded;
  }
  await expect(page.getByRole("heading", { name: "This page won't load" })).toBeVisible();
  await expect(page.getByRole("link", { name: "play another game" })).toHaveAttribute("href", "/");
  await checkLayout(page, "Won't load");
  // Reported once, only now it has given up.
  await expect.poll(() => reports.length).toBe(1);
  await page.clock.runFor(30_000);
  await expect(page.getByRole("heading", { name: "This page won't load" })).toBeVisible();
  expect(reports).toHaveLength(1);
  deployed();
  await page.getByRole("button", { name: "Reload" }).click();
  await expect(page.getByRole("button", { name: "Create a room" })).toBeVisible();
});
