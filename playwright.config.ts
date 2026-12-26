// End-to-end tests (`npm run e2e`): real browsers playing the built site, served by `wrangler dev` with its own empty
// database (.wrangler/e2e, wiped each run), so nothing touches the database you use for `npm run dev:worker`.
import { defineConfig, devices } from "@playwright/test";

const PORT = 8791;

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "retain-on-failure",
    // A Chrome that's already there, where Playwright can't download its own (Claude's cloud).
    launchOptions: { executablePath: process.env.E2E_CHROME },
  },
  // Every test runs at both widths.
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "phone", use: { ...devices["Pixel 7"] } },
  ],
  webServer: {
    command: "node e2e/serve.mjs",
    env: { PORT: String(PORT) },
    url: `http://localhost:${PORT}`,
    timeout: 180_000,
    // Never reuse a server already running: it could be one with your own data.
    reuseExistingServer: false,
    stdout: "ignore",
    stderr: "pipe",
  },
});
