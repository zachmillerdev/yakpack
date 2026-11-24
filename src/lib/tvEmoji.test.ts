// Colour emoji on a TV (tvEmoji.ts): Google's emoji font, added to each of the site's fonts for emoji only.
import { describe, expect, it } from "vitest";
import indexHtml from "../../index.html?raw";
import { emojiFaces, emojiOnly, FAMILIES } from "./tvEmoji";

describe("emojiOnly", () => {
  it("keeps emoji, and the joiners emoji are built from", () => {
    expect(emojiOnly("U+200d, U+2620, U+fe0f, U+1f308, U+1f3f3-1f3f4, U+e0062-e0063")).toBe(
      "U+200d, U+2620, U+fe0f, U+1f308, U+1f3f3-1f3f4, U+e0062-e0063",
    );
  });

  it("leaves digits, #, *, ©, ®, ™, arrows and shapes to the page's font", () => {
    expect(emojiOnly("U+23, U+2a, U+30-39, U+a9, U+ae, U+20e3, U+2122, U+2194-2199, U+25b6, U+2764")).toBe("U+20e3, U+2764");
  });
});

describe("emojiFaces", () => {
  const google = `
/* [0] */
@font-face {
  font-family: 'Noto Color Emoji';
  font-style: normal;
  font-weight: 400;
  font-display: swap;
  src: url(https://fonts.gstatic.com/a.0.woff2) format('woff2');
  unicode-range: U+1f1e6-1f1ff;
}
@font-face {
  font-family: 'Noto Color Emoji';
  src: url(https://fonts.gstatic.com/a.1.woff2) format('woff2');
  unicode-range: U+30-39, U+a9;
}`;

  it("makes each of Google's faces a face of each font, at each weight it's loaded at", () => {
    const css = emojiFaces(google, { Rubik: [500, 700], Oswald: [600] });
    const face = (family: string, weight: number) =>
      `@font-face { font-family: "${family}"; font-weight: ${weight}; font-display: swap; src: url(https://fonts.gstatic.com/a.0.woff2) format('woff2'); unicode-range: U+1f1e6-1f1ff; }`;
    expect(css.split("\n")).toEqual([face("Rubik", 500), face("Rubik", 700), face("Oswald", 600)]);
  });

  it("knows every font the site loads, at the same weights", () => {
    const loaded = Object.fromEntries(
      [...indexHtml.matchAll(/family=([^:&"]+):[a-z,]+@([^&"]+)/g)].map(([, family, weights]) => [
        family.replace(/\+/g, " "),
        weights.split(";").map((w) => Number(w.split(",").at(-1))),
      ]),
    );
    expect(loaded).toEqual(FAMILIES);
  });
});
