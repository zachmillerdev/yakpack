// What the Worker lists in each page's HTML for the browser to download straight away (worker/page-preloads.ts): the
// page's own code, which has to be the file App.tsx loads for that address, and what the page asks the API for.
import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { preloadsFor } from "../worker/page-preloads";

const TODAY = "2026-12-08";

/** An address for every page whose code loads when it's opened. */
const ADDRESSES = [
  "/tv",
  ...["slice", "ballpark", "dibs", "betcha", "wildcard", "offside", "her-name", "think-twice"].map((g) => `/${g}`),
  ...["slice", "ballpark", "dibs", "offside", "her-name", "wildcard"].flatMap((g) => [`/${g}/daily/${TODAY}`, `/${g}/results/abc123`]),
  "/slice/old-pies",
  "/ballpark/past-lineups",
  "/dibs/past-dailies",
  "/offside/past-lineups",
  "/her-name/past-roll-calls",
  `/wildcard/daily/${TODAY}`,
  "/wildcard/past-hands",
  ...["slice", "ballpark", "offside", "wildcard"].map((g) => `/${g}/history`),
  "/her-name/all",
];

describe("page preloads", () => {
  it("names every page's own code, as App.tsx and the games list load it", () => {
    const codes = ADDRESSES.map((a) => preloadsFor(a).code);
    for (const code of codes) expect(code && existsSync(code), `${code}`).toBe(true);

    // Every page that loads when it's opened is covered: lazyPage(() => import("./games/slice/pages/Daily")).
    const lazy = (file: string, dir: string) =>
      [...readFileSync(file, "utf8").matchAll(/lazyPage\(\(\) => import\("\.\/([^"]+)"\)\)/g)].map((m) => `${dir}/${m[1]}.tsx`);
    const loaded = [...lazy("src/App.tsx", "src"), ...lazy("src/games/index.ts", "src/games")];
    expect(new Set(codes)).toEqual(new Set(loaded));
  });

  it("asks the API for what each page asks for first", () => {
    expect(preloadsFor("/")).toEqual({ code: null, api: ["/api/me"] });
    expect(preloadsFor(`/slice/daily/${TODAY}`).api).toEqual([`/api/slice/daily/${TODAY}/results`]);
    expect(preloadsFor("/offside").api).toEqual(["/api/offside/daily", "/api/me/games?type=offside"]);
    expect(preloadsFor("/her-name/past-roll-calls").api).toEqual(["/api/her-name/daily/leftovers"]);
    expect(preloadsFor("/dibs/results/abc123").api).toEqual(["/api/games/abc123"]);
    expect(preloadsFor("/think-twice").api).toEqual([]);
    // Not a page: nothing.
    expect(preloadsFor("/nowhere/at/all")).toEqual({ code: null, api: [] });
  });
});
