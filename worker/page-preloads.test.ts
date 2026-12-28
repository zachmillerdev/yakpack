// What a page opened directly tells the browser to download early (page-preloads.ts), by browser.
import { expect, it } from "vitest";
import { preloadTags } from "./page-preloads";

const CHROME = "Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36";
const LG_TV = "Mozilla/5.0 (Web0S; Linux/SmartTV) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/87.0.3945.79 Safari/537.36 WebAppManager";
const FIREFOX = "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:140.0) Gecko/20100101 Firefox/140.0";
const SAFARI = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.3 Safari/605.1.15";
const IPHONE_CHROME =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/140.0.0.0 Mobile/15E148 Safari/604.1";

const tagsFor = (userAgent: string) =>
  preloadTags(new Request("https://yakpack.fun/offside", { headers: { "user-agent": userAgent } }), async () =>
    Response.json({ "src/games/offside/Offside.tsx": ["/assets/Offside-1.js"] }),
  );

it("lists the page's code, and the API answers it asks for", async () => {
  for (const browser of [CHROME, LG_TV, FIREFOX, ""]) {
    const tags = await tagsFor(browser);
    expect(tags, browser).toContain('href="/assets/Offside-1.js"');
    expect(tags, browser).toContain('as="fetch" href="/api/offside/daily"');
  }
});

it("leaves the API answers out for Safari's engine, which would ask for them twice", async () => {
  for (const browser of [SAFARI, IPHONE_CHROME]) {
    const tags = await tagsFor(browser);
    expect(tags, browser).toContain('href="/assets/Offside-1.js"');
    expect(tags, browser).not.toContain("/api/");
  }
});
