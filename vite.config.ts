import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import { cloudflareTest, readD1Migrations } from "@cloudflare/vitest-plugin";
// @ts-ignore: Node's types aren't installed (the app runs in browsers); this file runs in Node when building.
import { readFileSync } from "node:fs";

// Slice's category count, worked out here at build time so the app doesn't have to include the categories (and
// their answers) just to show how many there are. Each category has one `title:` line (categories.test.ts checks
// this count against the real one).
const categoriesSource: string = readFileSync(new URL("./src/games/slice/categories.ts", import.meta.url), "utf8");
const sliceCategoryCount = (categoriesSource.match(/^    title: "/gm) ?? []).length;

// How many women Her name knows, for the Yak Pack card, without the card having to load the whole list.
const herNameWomen: number = JSON.parse(readFileSync(new URL("./src/games/her-name/data/women.json", import.meta.url), "utf8")).women
  .length;

export default defineConfig({
  plugins: [react()],
  define: { __SLICE_CATEGORY_COUNT__: JSON.stringify(sliceCategoryCount), __HER_NAME_WOMEN__: JSON.stringify(herNameWomen) },
  build: {
    // TV browsers are old (LG's are Chromium 87, see README "Testing on a TV"): keep the CSS fallbacks they need, like
    // `min-height: 100vh` before `100dvh`, which the build drops for newer browsers alone.
    cssTarget: ["chrome87", "edge111", "firefox114", "safari16.4"],
  },
  server: {
    // `npm run dev` runs the app on 5173 and the Worker (wrangler dev) on 8787; send /api requests (including
    // Ballpark's WebSockets) there.
    proxy: { "/api": { target: "http://localhost:8787", ws: true } },
  },
  test: {
    projects: [
      // The game rules and other plain code, in Node.
      { extends: true, test: { name: "app", include: ["src/**/*.test.ts"] } },
      // The app's screens (React Testing Library), in a stand-in browser (happy-dom), with the API and WebSockets faked
      // (src/test/).
      {
        extends: true,
        test: { name: "ui", include: ["src/**/*.test.tsx"], environment: "happy-dom", setupFiles: ["./src/test/setup.ts"] },
      },
      // The Worker (worker/), inside Cloudflare's Workers runtime, with its bindings from wrangler.toml: a local D1
      // database with every migration applied (worker/test/setup.ts), and real Durable Objects.
      {
        plugins: [
          cloudflareTest(async () => ({
            wrangler: { configPath: "./wrangler.toml" },
            // Stand-in keys, so no test can reach the real Claude API or Google with the ones in .dev.vars.
            miniflare: {
              bindings: {
                ANTHROPIC_API_KEY: "test-key",
                GOOGLE_CLIENT_ID: "test-client.apps.googleusercontent.com",
                GOOGLE_CLIENT_SECRET: "test-secret",
                SITE_ORIGIN: "https://yakpack.fun",
                TEST_MIGRATIONS: await readD1Migrations("./migrations"),
              },
            },
          })),
        ],
        test: { name: "worker", include: ["worker/**/*.test.ts"], setupFiles: ["./worker/test/setup.ts"] },
      },
    ],
    coverage: {
      // `npm run coverage`. Counts all the code, the app and the Worker, whether or not any test loads it; only the
      // tests themselves (and their test data and helpers) and type declarations are left out. Istanbul, because
      // V8's own coverage doesn't work inside the Workers runtime.
      provider: "istanbul",
      include: ["src/**/*.{ts,tsx}", "worker/**/*.ts"],
      exclude: ["**/*.test.{ts,tsx}", "**/*.expectations.ts", "**/*.d.ts", "worker/test/**", "src/test/**"],
      reporter: ["text-summary", "json-summary"],
    },
  },
});
