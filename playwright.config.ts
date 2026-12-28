// End-to-end tests (`npm run e2e`): real browsers playing the built site, served by `wrangler dev` with its own empty
// database (.wrangler/e2e, wiped each run), so nothing touches the database you use for `npm run dev:worker`.
import { defineConfig, devices } from "@playwright/test";

const PORT = 8791;
/** In Safari's engine instead of Chrome: once a week (.github/workflows/weekly-tests.yml). Not Safari itself, but close. */
const SAFARI = !!process.env.SAFARI;
// Safari drops the site's cookies on a plain http://localhost (they're Secure), so it gets https, with a made-up certificate.
const SITE = `${SAFARI ? "https" : "http"}://localhost:${PORT}`;

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  // More than Playwright's usual half of the cores: the room tests mostly wait. (Safari's engine is slower: the usual.)
  workers: SAFARI ? undefined : 4,
  // Safari's engine is slower here, and much slower on GitHub.
  timeout: SAFARI ? 90_000 : 30_000,
  expect: { timeout: SAFARI ? 15_000 : 5_000 },
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: SITE,
    ignoreHTTPSErrors: SAFARI,
    // Not on every test: recording slows them all down, enough for some to fail with 4 workers.
    trace: "on-first-retry",
    // A Chrome that's already there, where Playwright can't download its own (Claude's cloud).
    launchOptions: { executablePath: SAFARI ? undefined : process.env.E2E_CHROME },
  },
  // Every test runs at both widths.
  projects: [
    { name: "desktop", use: { ...devices[SAFARI ? "Desktop Safari" : "Desktop Chrome"] } },
    { name: "phone", use: { ...devices[SAFARI ? "iPhone 15" : "Pixel 7"] } },
  ],
  webServer: {
    command: "node e2e/serve.mjs",
    env: { PORT: String(PORT), PROTOCOL: SAFARI ? "https" : "http" },
    url: SITE,
    ignoreHTTPSErrors: SAFARI,
    timeout: 180_000,
    // Never reuse a server already running: it could be one with your own data.
    reuseExistingServer: false,
    stdout: "ignore",
    stderr: "pipe",
  },
});
