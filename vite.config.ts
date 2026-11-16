import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
// @ts-ignore: Node's types aren't installed (the app runs in browsers); this file runs in Node when building.
import { readFileSync } from "node:fs";

// Slice's category count, worked out here at build time so the app doesn't have to include the categories (and
// their answers) just to show how many there are. Each category has one `title:` line (categories.test.ts checks
// this count against the real one).
const categoriesSource: string = readFileSync(new URL("./src/games/slice/categories.ts", import.meta.url), "utf8");
const sliceCategoryCount = (categoriesSource.match(/^    title: "/gm) ?? []).length;

export default defineConfig({
  plugins: [react()],
  define: { __SLICE_CATEGORY_COUNT__: JSON.stringify(sliceCategoryCount) },
  server: {
    // `npm run dev` runs the app on 5173 and the Worker (wrangler dev) on 8787; send /api requests (including
    // Ballpark's WebSockets) there.
    proxy: { "/api": { target: "http://localhost:8787", ws: true } },
  },
  test: {
    coverage: {
      // `npm run coverage`. Counts all the code, the app and the Worker, whether or not any test loads it; only the
      // tests themselves (and their test data) and type declarations are left out.
      provider: "v8",
      include: ["src/**/*.{ts,tsx}", "worker/**/*.ts"],
      exclude: ["**/*.test.{ts,tsx}", "**/*.expectations.ts", "**/*.d.ts"],
      reporter: ["text-summary", "json-summary"],
    },
  },
});
