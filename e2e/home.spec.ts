// Yak Pack's home page, in a real browser: today's dailies come in the page itself (worker/previews.ts), so they show
// with it, without another trip to the server.
import { expect } from "@playwright/test";
import { mainButtons } from "../scripts/home-buttons.mjs";
import { ROOM_GAMES } from "../src/games/list";
import { startDaily, test } from "./helpers";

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

test("Create a room works again after going back before the room's page loads", async ({ page }) => {
  await page.goto("/");
  let load = () => {};
  const loading = new Promise<void>((resolve) => (load = resolve));
  await page.route("**/assets/Slice-*.js", async (route) => {
    await loading;
    await route.continue();
  });
  await page.getByRole("button", { name: "Create a room" }).click();
  await expect(page).toHaveURL(/room=/);
  await page.goBack();
  await expect(page.getByRole("button", { name: "Create a room" })).toBeEnabled();
  load();
});

test("someone new can sign in, and just looking makes no guest", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/api/auth/google?return=%2F");
  // What the live check looks for (scripts/smoke.mjs).
  for (const [name, button] of Object.entries(mainButtons(page))) await expect(button, name).toBeVisible();
  expect(await page.context().cookies()).toEqual([]);

  // Not when the server didn't say who this is: they may be signed in already.
  await page.route("**/api/me", (route) => route.fulfill({ status: 500, body: "{}" }));
  const answered = page.waitForResponse("**/api/me");
  await page.reload();
  await answered;
  await expect(page.getByRole("heading", { name: "Today's puzzles" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Sign in" })).toBeHidden();
});

test("a built file that isn't there is a 404 that isn't kept", async ({ request }) => {
  const res = await request.get("/assets/missing-1234.js");
  expect(res.status()).toBe(404);
  expect(res.headers()["cache-control"]).toBe("no-store");
});

test("a page opened directly gets its code and data at once, each asked for once", async ({ page }) => {
  const day = await page.request.get("/").then(async (r) => (await r.text()).match(/"day":"([\d-]+)"/)![1]);
  for (const path of [`/slice/daily/${day}`, "/offside", "/ballpark/past-lineups", "/her-name"]) {
    const asked = new Map<string, number>();
    const count = (r: { url(): string }) => {
      const url = new URL(r.url());
      if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/assets/")) {
        asked.set(url.pathname + url.search, (asked.get(url.pathname + url.search) ?? 0) + 1);
      }
    };
    page.on("request", count);
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    page.off("request", count);

    // The HTML lists them…
    const html = await page.request.get(path).then((r) => r.text());
    expect(html, path).toContain('rel="modulepreload"');
    // …and nothing's downloaded twice (a preload the page's own request didn't pick up would be).
    const twice = [...asked].filter(([, n]) => n > 1).map(([url]) => url);
    expect.soft(twice, path).toEqual([]);
  }
});

test("a crash is reported without cookies or the address's ids, and a dropped connection isn't", async ({ page }) => {
  await page.goto("/slice/results/nobody?room=WXYZ");
  const sent = page.waitForRequest("**/api/errors");
  await page.evaluate(() => {
    setTimeout(() => void Promise.reject(new TypeError("Failed to fetch")));
    setTimeout(() => {
      throw new Error("e2e crash");
    }, 50);
  });
  const request = await sent;
  expect(request.postDataJSON()).toMatchObject({ message: "Error: e2e crash", path: "/slice/results/:id" });
  expect(await request.headerValue("cookie")).toBeNull();
  expect((await request.response())?.status()).toBe(204);
});

test("an old address goes to its new one, even with a doubled slash", async ({ page }) => {
  for (const path of ["/games/slice", "/games//slice"]) {
    // (It moves on before it has loaded, which Safari's engine calls an error.)
    await page.goto(path).catch(() => {});
    await expect(page, path).toHaveURL(/:\d+\/slice$/);
  }
});

test("hiding the page just after a tap isn't a crash", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  // As Safari does it: an engine that's still starting when it's closed says it couldn't.
  await page.addInitScript(() => {
    // (A computer keeps its engine while the page is hidden.)
    Object.defineProperty(navigator, "userAgent", { get: () => "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Safari/604.1" });
    const { close } = AudioContext.prototype;
    const starting: (() => void)[] = [];
    AudioContext.prototype.resume = () =>
      new Promise((_, refuse) => starting.push(() => refuse(new DOMException("Context is closed", "InvalidStateError"))));
    AudioContext.prototype.close = function () {
      for (const refuse of starting.splice(0)) refuse();
      document.documentElement.dataset.closed = "yes";
      return close.call(this);
    };
  });
  await page.goto("/dibs");
  await page.getByRole("heading").first().click();
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", { get: () => true, configurable: true });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect(page.locator("html")).toHaveAttribute("data-closed", "yes");
  await page.waitForTimeout(200);
  expect(errors).toEqual([]);
});

test("a pasted room code or invite link joins the room", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Create a room" }).click();
  await expect(page).toHaveURL(/room=/);
  await expect(page.getByText("Players (1/8)")).toBeVisible();
  const link = page.url();
  const code = new URL(link).searchParams.get("room")!;
  for (const [path, label] of [
    ["/", "Got a code?"],
    ["/slice", "Join with a code"],
    ["/ballpark", "Join with a code"],
    ["/dibs", "Join with a code"],
  ]) {
    for (const pasted of [` ${code}`, link]) {
      await page.goto(path);
      await page.getByLabel(label).focus();
      // (As a paste does: a box with a length limit cuts it short. fill() would skip that.)
      await page.evaluate((text) => document.execCommand("insertText", false, text), pasted);
      await expect(page.getByLabel(label), `${pasted} on ${path}`).toHaveValue(code);
    }
  }
  await page.goto("/");
  await page.getByLabel("Got a code?").fill(link);
  await page.getByRole("button", { name: "Join" }).click();
  await expect(page).toHaveURL(link);
});

test("every room game's page fits the screen", async ({ page }) => {
  // The narrowest phone still about, on the phone run.
  const size = page.viewportSize()!;
  if (size.width < 500) await page.setViewportSize({ width: 360, height: size.height });
  for (const { slug } of ROOM_GAMES) {
    await page.goto(`/${slug}`);
    await expect(page.getByLabel("Join with a code")).toBeVisible();
    // (Measured card by card: the page hides what sticks out, so it doesn't scroll sideways.)
    const wide = await page
      .locator("section")
      .evaluateAll((cards) => cards.filter((c) => c.getBoundingClientRect().right > innerWidth).length);
    expect(wide, `${slug}'s cards off the screen`).toBe(0);
  }
});
