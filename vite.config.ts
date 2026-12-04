import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import { cloudflareTest, readD1Migrations } from "@cloudflare/vitest-plugin";
// @ts-ignore: Node's types aren't installed (the app runs in browsers); this file runs in Node when building.
import { readFileSync } from "node:fs";

// How many women Her name knows, for its Name them all card, without the card having to load the whole list.
const herNameWomen: number = JSON.parse(readFileSync(new URL("./src/games/her-name/data/women.json", import.meta.url), "utf8")).women
  .length;

// This build's id, in the page (__BUILD_ID__) and in /version.json, which is never cached: a page left open across a
// deploy sees a different id there and reloads before a daily or a room (src/lib/version.ts).
const buildId = Date.now().toString(36);

export default defineConfig({
  plugins: [
    react(),
    {
      name: "version-file",
      generateBundle() {
        this.emitFile({ type: "asset", fileName: "version.json", source: JSON.stringify({ id: buildId }) });
      },
    },
  ],
  define: { __HER_NAME_WOMEN__: JSON.stringify(herNameWomen), __BUILD_ID__: JSON.stringify(buildId) },
  build: {
    // TV browsers are old (LG's are Chromium 87, see README "Testing on a TV"): keep the CSS fallbacks they need, like
    // `min-height: 100vh` before `100dvh`, which the build drops for newer browsers alone.
    cssTarget: ["chrome87", "edge111", "firefox114", "safari16.4"],
    // Small files go inline, except fonts: a page downloads only the fonts it shows, but everything inline in the CSS.
    assetsInlineLimit: (file) => (file.endsWith(".woff2") ? false : undefined),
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
        // The runner sends the Workers runtime every module it has loaded in one message, which can't be over 32 MiB,
        // and each comes with an inline source map, far bigger than the code for the games' data. So the data goes
        // without: JSON as one JSON.parse string (no map), and other big modules (Dibs's words) with none.
        json: { stringify: true, namedExports: false },
        plugins: [
          {
            name: "no-data-source-maps",
            enforce: "post",
            transform: (code) => (code.length > 500_000 ? { code, map: { mappings: "" } } : undefined),
          },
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
  },
});
