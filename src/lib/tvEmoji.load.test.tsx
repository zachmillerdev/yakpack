// Loading colour emoji on a TV (tvEmoji.ts): Google's stylesheet, turned into faces of the site's fonts.
import { afterEach, expect, it, vi } from "vitest";
import { addColourEmoji } from "./tvEmoji";

afterEach(() => {
  vi.unstubAllGlobals();
  document.head.querySelectorAll("style").forEach((s) => s.remove());
});

it("adds the emoji to the page's fonts", async () => {
  const google = "@font-face { src: url(https://fonts.gstatic.com/a.woff2) format('woff2'); unicode-range: U+1f389; }";
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(google)),
  );
  await addColourEmoji();
  const css = [...document.head.querySelectorAll("style")].map((s) => s.textContent).join("\n");
  expect(css).toContain(
    `@font-face { font-family: "Rubik"; font-weight: 800; font-display: swap; src: url(https://fonts.gstatic.com/a.woff2)`,
  );
});

it("leaves the page alone without the network", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => Promise.reject(new TypeError("offline"))),
  );
  await addColourEmoji();
  expect(document.head.querySelector("style")).toBeNull();
});
