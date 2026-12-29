// Looks over a screen for what's easy to miss by eye: buttons side by side that aren't the same height, rows that don't
// line up, and text that's cut off or runs off the screen. The games' tests call it on each main screen they reach.
import { expect, type Page } from "@playwright/test";

/** Screens slide and pop in, so a problem only counts once it's still there after this long. */
const SETTLE_MS = 2500;

export async function checkLayout(page: Page, screen: string) {
  let problems = await page.evaluate(findProblems);
  for (const end = Date.now() + SETTLE_MS; problems.length && Date.now() < end; problems = await page.evaluate(findProblems))
    await page.waitForTimeout(100);
  // Soft, so one run reports every screen.
  expect.soft(problems, `${screen}, ${page.viewportSize()?.width}px wide`).toEqual([]);
}

/** Runs in the page. */
export function findProblems(): string[] {
  /** Less than this is only rounding. */
  const SLACK = 0.6;
  /** Controls further apart than this aren't seen together. */
  const NEAR = 24;
  const problems = new Set<string>();
  const say = (el: Element) => {
    const text = (el.getAttribute("aria-label") ?? el.textContent ?? "").replace(/\s+/g, " ").trim();
    return `"${text.slice(0, 40) || el.getAttribute("placeholder") || el.tagName.toLowerCase()}"`;
  };
  const px = (n: number) => `${Math.round(n * 10) / 10}px`;
  const shown = (el: Element) => el.checkVisibility({ opacityProperty: true, visibilityProperty: true });
  const ancestors = (el: Element) => {
    const all: Element[] = [];
    for (let p = el.parentElement; p; p = p.parentElement) all.push(p);
    return all;
  };
  /** Clipped to a dot: only for screen readers. */
  const unseen = (el: Element) => [el, ...ancestors(el)].some((p) => p.clientWidth <= 1 && getComputedStyle(p).overflow !== "visible");

  // Buttons (and the boxes beside them) on one line.
  const drawn = (el: Element) => {
    const s = getComputedStyle(el);
    return (
      parseFloat(s.borderTopWidth) > 0 || !/^(transparent|rgba\(0, 0, 0, 0\))$/.test(s.backgroundColor) || s.backgroundImage !== "none"
    );
  };
  const controls = [...document.querySelectorAll('button, a, input:not([type="checkbox"], [type="radio"], [type="range"])')]
    .filter((el) => shown(el) && !unseen(el) && drawn(el))
    .map((el) => ({ el, set: el.closest('[role="group"]'), above: ancestors(el).slice(0, 3) }));
  for (const [i, one] of controls.entries())
    for (const other of controls.slice(i + 1)) {
      if (!one.above.some((p) => other.above.includes(p))) continue;
      // A set of choices in one outline ("Normal | Fast") is one thing to whatever's beside it.
      const [a, b] = [one, other].map(({ el, set }) => ({
        el,
        r: (one.set !== other.set && set && drawn(set) ? set : el).getBoundingClientRect(),
      })) as [{ el: Element; r: DOMRect }, { el: Element; r: DOMRect }];
      const [left, right] = a.r.left < b.r.left ? [a, b] : [b, a];
      const gap = right.r.left - left.r.right;
      const overlap = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
      if (gap < 0 || gap > NEAR || overlap < Math.min(a.r.height, b.r.height) / 2) continue;
      if (Math.abs(a.r.height - b.r.height) > SLACK)
        problems.add(`${say(left.el)} is ${px(left.r.height)} tall, but ${say(right.el)} beside it is ${px(right.r.height)}`);
      else if (Math.abs(a.r.top - b.r.top) > SLACK)
        problems.add(`${say(left.el)} and ${say(right.el)} are side by side, but ${px(Math.abs(a.r.top - b.r.top))} out of line`);
    }

  // A button wider than the card it's in. (One in a row that scrolls sideways, or placed by hand, can be past its edge.)
  for (const { el } of controls) {
    const above = ancestors(el);
    const card = above.find((p) => p !== document.body && drawn(p));
    if (!card || getComputedStyle(el).position === "absolute") continue;
    if (above.slice(0, above.indexOf(card) + 1).some((p) => /auto|scroll/.test(getComputedStyle(p).overflowX))) continue;
    const [r, c] = [el.getBoundingClientRect(), card.getBoundingClientRect()];
    if (r.right > c.right + 1 || r.left < c.left - 1) problems.add(`${say(el)} sticks out of its box`);
  }

  // A list's rows, one under another.
  for (const list of document.querySelectorAll("ul, ol")) {
    const rows = [...list.children]
      .filter(shown)
      .map((el) => ({ el, r: el.getBoundingClientRect(), pad: parseFloat(getComputedStyle(el).paddingLeft) }));
    if (rows.length < 2 || rows.some(({ r }, i) => i > 0 && r.top < rows[i - 1]!.r.bottom - SLACK)) continue;
    // Where what's in it starts: your own row's highlight sticks out on purpose.
    const starts = rows.map(({ r, pad }) => r.left + pad);
    for (const [i, { el }] of rows.entries()) {
      const off = Math.abs(starts[i]! - starts[0]!);
      if (off > SLACK) problems.add(`the row ${say(el)} starts ${px(off)} out of line`);
    }
  }

  // On a computer every game's room is as wide, and a button is as wide as its words (one the page's width is a phone's).
  const wide = document.documentElement.clientWidth;
  if (wide >= 1000) {
    const footer = document.querySelector("[data-room-footer]")?.getBoundingClientRect();
    if (footer && (footer.width < 820 || footer.width > 860)) problems.add(`the room is ${px(footer.width)} wide, not 860px`);
    for (const { el } of controls)
      if (el.matches("button") && getComputedStyle(el).textAlign === "center" && el.getBoundingClientRect().width > 480)
        problems.add(`${say(el)} is ${px(el.getBoundingClientRect().width)} wide`);
  }

  // Text, wherever it is.
  if (document.documentElement.scrollWidth > wide + 1)
    problems.add(`the page is ${document.documentElement.scrollWidth - wide}px too wide`);
  // Over a game's scenery (lib/ui/Scenery.tsx), text near the bottom has something solid behind it.
  const page = document.querySelector("[data-scenery]");
  const ground = page?.querySelector(":scope > [aria-hidden] > svg")?.checkVisibility() ? innerHeight * 0.6 : Infinity;
  const solid = (el: Element) => {
    const s = getComputedStyle(el);
    const alpha = /^rgba\(.*, ([\d.]+)\)$/.exec(s.backgroundColor)?.[1] ?? "1";
    return s.backgroundImage !== "none" || Number(alpha) > 0.85;
  };
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const el = walker.currentNode.parentElement;
    if (!el || !walker.currentNode.nodeValue?.trim() || !shown(el) || unseen(el) || el.closest('svg, [aria-hidden="true"]')) continue;
    const range = document.createRange();
    range.selectNodeContents(walker.currentNode);
    const r = range.getBoundingClientRect();
    if (!r.width) continue;
    // A word split over two lines ("Samanth" / "a").
    for (const word of walker.currentNode.nodeValue.matchAll(/[\p{L}\p{N}]+/gu)) {
      const letters = document.createRange();
      letters.setStart(walker.currentNode, word.index);
      letters.setEnd(walker.currentNode, word.index + word[0].length);
      const lines = [...letters.getClientRects()].filter((line) => line.width);
      if (lines.some((line) => line.top > lines[0]!.top + line.height / 2)) problems.add(`"${word[0]}" is split over two lines`);
    }
    const around = [el, ...ancestors(el)];
    if (r.top > ground && r.bottom < innerHeight && !around.slice(0, around.indexOf(page!)).some(solid))
      problems.add(`${say(el)} is straight on the scenery`);
    // Something you scroll sideways shows the rest, and "…" says there's more.
    const styles = around.map((p) => ({ p, s: getComputedStyle(p) }));
    if (styles.some(({ s }) => /auto|scroll/.test(s.overflowX) || s.textOverflow === "ellipsis")) continue;
    if (r.right > wide + 1 || r.left < -1) problems.add(`${say(el)} runs off the side of the screen`);
    const box = around.find((p) => p.matches("button, a") && drawn(p))?.getBoundingClientRect();
    if (box && (r.right > box.right + 1 || r.left < box.left - 1)) problems.add(`${say(el)} is wider than its button`);
    for (const { p, s } of styles) {
      if (s.overflowX === "visible" || p === document.body || p === document.documentElement) continue;
      const c = p.getBoundingClientRect();
      if (r.right > c.right + 1 || r.left < c.left - 1) problems.add(`${say(el)} is cut off at the side`);
      // (A line's box is a little taller than its letters.)
      else if (!/auto|scroll/.test(s.overflowY) && (r.bottom > c.bottom + r.height * 0.25 || r.top < c.top - r.height * 0.25))
        problems.add(`${say(el)} is cut off at the top or bottom`);
    }
  }
  return [...problems];
}
