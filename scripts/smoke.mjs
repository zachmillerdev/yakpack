// Checks the live site after a deploy, and once a day (.github/workflows/smoke.yml): every game's page opens at both
// widths without errors, the home page has its main buttons, and every daily is there. Only looks: it plays nothing and makes no players.
//   node scripts/smoke.mjs [--url https://yakpack.fun] [--commit <sha, to wait for its deploy>]
import { chromium, devices } from "@playwright/test";
import { parseArgs } from "node:util";
import { GAME_LIST } from "../src/games/list.ts";
import { mainButtons } from "./home-buttons.mjs";

const { values } = parseArgs({ options: { url: { type: "string", default: "https://yakpack.fun" }, commit: { type: "string" } } });
const site = values.url.replace(/\/$/, "");
const wait = (seconds) => new Promise((done) => setTimeout(done, seconds * 1000));
const get = (path) => fetch(site + path, { cache: "no-store", signal: AbortSignal.timeout(20_000) });

const slugs = GAME_LIST.map((g) => g.slug);

/** Everything wrong with one page. */
async function visitPage(browser, { device, path }) {
  const found = [];
  const bad = (what) => found.push(`${path} (${device}): ${what}`);
  const context = await browser.newContext(devices[device]);
  const page = await context.newPage();
  page.on("pageerror", (e) => bad(/** @type {Error} */ (e).message));
  page.on("response", (r) => {
    const { origin, pathname } = new URL(r.url());
    if (origin === site && (r.status() >= 500 || (r.status() >= 400 && pathname.startsWith("/assets/")))) bad(`${r.status()} ${pathname}`);
  });
  try {
    const res = await page.goto(site + path, { timeout: 30_000 });
    if (res?.status() !== 200) bad(`${res?.status()}`);
    // The app has drawn the page, and it isn't the one for addresses that don't exist.
    await page.getByRole("heading").first().waitFor({ timeout: 15_000 });
    await page.waitForLoadState("networkidle", { timeout: 15_000 }).catch(() => {});
    if ((await page.title()).startsWith("Page not found")) bad("page not found");
    if (/^(Updating|Won't load)/.test(await page.title())) bad("its code didn't load");
    if (path === "/") {
      for (const [name, button] of Object.entries(mainButtons(page))) {
        await button.waitFor({ timeout: 5_000 }).catch(() => bad(`no "${name}"`));
      }
    }
  } catch (e) {
    bad(/** @type {Error} */ (e).message.split("\n")[0]);
  }
  await context.close();
  return found;
}

/** Everything wrong with the site right now. */
async function problems() {
  const found = [];
  const daily = await get("/api/daily").then(
    async (r) => (r.ok ? await r.json() : null),
    () => null,
  );
  if (!daily?.games?.length) found.push("/api/daily: no dailies");
  await Promise.all(
    (daily?.games ?? []).map(async ({ game }) => {
      const status = await get(`/api/${game}/daily`).then(
        (r) => r.status,
        () => "no answer",
      );
      if (status !== 200) found.push(`/api/${game}/daily: ${status}`);
    }),
  );

  const visits = ["Pixel 7", "Desktop Chrome"].flatMap((device) => ["/", ...slugs.map((s) => `/${s}`)].map((path) => ({ device, path })));
  const browser = await chromium.launch();
  // A few pages at a time.
  const next = async () => {
    for (let visit = visits.shift(); visit; visit = visits.shift()) found.push(...(await visitPage(browser, visit)));
  };
  try {
    await Promise.all([next(), next(), next(), next()]);
  } finally {
    await browser.close();
  }
  return found;
}

if (values.commit) {
  // Cloudflare says the build is done slightly before every visitor gets it.
  for (let i = 0; i < 18; i++) {
    const live = await get("/version.json").then(
      (r) => r.json(),
      () => null,
    );
    if (live?.commit === values.commit) break;
    await wait(10);
  }
}

// Three tries, minutes apart, so a passing blip isn't a broken site.
let found = [];
for (const pause of [0, 60, 120]) {
  await wait(pause);
  found = await problems();
  if (!found.length) break;
  console.log(`Problems:\n${found.map((p) => `  ${p}`).join("\n")}`);
}
if (found.length) process.exitCode = 1;
else console.log(`${site} is fine: ${slugs.length} games, at both widths.`);
