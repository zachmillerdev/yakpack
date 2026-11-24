// Colour emoji on a TV's browser. TVs often have no colour emoji font, so emoji come out black and white. On a TV,
// this loads Google's Noto Color Emoji (Google picks the file the TV can draw) and adds it to each of the site's fonts
// for emoji characters only, so every font on the page draws emoji in colour without changing any font settings.

/**
 * The site's fonts and the weights each is loaded at, as in index.html (tvEmoji.test.ts checks they match). The emoji
 * go in at those weights only: a weight the font doesn't have would pick the emoji face for the letters too, and they'd
 * fall back to the browser's own font.
 */
export const FAMILIES: Record<string, number[]> = {
  "Bricolage Grotesque": [500, 700, 800],
  "IBM Plex Sans": [400, 500, 600],
  "IBM Plex Mono": [400, 500],
  Caveat: [600, 700],
  Oswald: [500, 600, 700],
  Fredoka: [500, 600, 700],
  Quicksand: [500, 600, 700],
  Rubik: [500, 600, 700, 800],
};

const EMOJI_CSS = "https://fonts.googleapis.com/css2?family=Noto+Color+Emoji&display=swap";

/**
 * The emoji font's characters, without the ones that also appear in plain text and should keep the page's font:
 * digits, # and *, ©, ®, ™, arrows and shapes (the emoji font has them for keycaps and the like).
 */
export function emojiOnly(range: string): string {
  const keep = (from: number) => from >= 0x2600 || from === 0x200d || from === 0x20e3;
  return range
    .split(",")
    .map((part) => part.trim())
    .filter((part) => /^U\+[0-9a-f]+(-[0-9a-f]+)?$/i.test(part) && keep(parseInt(part.slice(2), 16)))
    .join(", ");
}

/** Google's emoji font faces (its stylesheet), as faces of each of the site's fonts. */
export function emojiFaces(css: string, families: Record<string, number[]> = FAMILIES): string {
  const faces: string[] = [];
  for (const [, body] of css.matchAll(/@font-face\s*{([^}]*)}/g)) {
    const src = /src:\s*([^;]+);/.exec(body)?.[1];
    const range = emojiOnly(/unicode-range:\s*([^;]+);/.exec(body)?.[1] ?? "");
    if (!src || !range) continue;
    for (const [family, weights] of Object.entries(families)) {
      for (const weight of weights) {
        faces.push(
          `@font-face { font-family: "${family}"; font-weight: ${weight}; font-display: swap; src: ${src}; unicode-range: ${range}; }`,
        );
      }
    }
  }
  return faces.join("\n");
}

/** Adds colour emoji to the page's fonts. Without the network, emoji just stay as they were. */
export async function addColourEmoji(): Promise<void> {
  try {
    const css = await (await fetch(EMOJI_CSS)).text();
    const style = document.createElement("style");
    style.textContent = emojiFaces(css);
    document.head.append(style);
  } catch {
    // Black and white it is.
  }
}
