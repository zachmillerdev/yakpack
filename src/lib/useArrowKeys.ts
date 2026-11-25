// Moving around a page with a TV remote's arrows: each arrow moves to the nearest button, link or box that way, and the
// remote's middle button presses it (a TV browser sends it as Enter). Used on the pages a TV opens: the home page (to
// reach "Open it here", for /tv) and /tv.
import { useEffect } from "react";

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

type Direction = "up" | "down" | "left" | "right";
const DIRECTIONS: Record<string, Direction> = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right" };
/** The same keys by number, for older TV browsers that don't name them. */
const KEY_CODES: Record<number, Direction> = { 37: "left", 38: "up", 39: "right", 40: "down" };

/** While mounted, the arrow keys move between the page's buttons and links. The first press goes to `start` if it's there. */
export function useArrowKeys(start?: string): void {
  useEffect(() => {
    // A TV browser can keep the remote's keys for itself (its address bar) until the page is picked: ask for them.
    try {
      window.focus();
    } catch {
      // Not allowed: the first click on the page does it.
    }
    const onKey = (e: KeyboardEvent) => {
      const direction = DIRECTIONS[e.key] ?? KEY_CODES[e.keyCode];
      if (!direction || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      const active = document.activeElement;
      const from = active instanceof HTMLElement && active !== document.body && active.matches(FOCUSABLE) ? active : null;
      // Typing: left and right move along the text until its end.
      if (from && keepsArrow(from, direction)) return;
      const next = from ? nearest(from, direction) : startAt(start);
      if (!next) return;
      e.preventDefault();
      next.focus();
    };
    // (Early, before anything else on the page sees the key.)
    document.addEventListener("keydown", onKey, true);
    return () => document.removeEventListener("keydown", onKey, true);
  }, [start]);
}

/**
 * Whether the element uses this arrow itself: a text box, for moving along its text (until the caret reaches the end),
 * or one that says so with `data-keep-arrows` (like "left right", for a slider that uses them).
 */
function keepsArrow(el: HTMLElement, direction: Direction): boolean {
  const kept = el.dataset.keepArrows;
  if (kept) return kept.split(" ").includes(direction);
  if (el instanceof HTMLSelectElement) return direction === "up" || direction === "down";
  if (el instanceof HTMLTextAreaElement) return true;
  if (!(el instanceof HTMLInputElement) || direction === "up" || direction === "down") return false;
  try {
    const { selectionStart: at, selectionEnd: end, value } = el;
    if (at == null || at !== end) return at != null;
    return direction === "left" ? at > 0 : at < value.length;
  } catch {
    return false; // (A checkbox and the like: no text.)
  }
}

/** Every element that can take focus and can be seen. */
function candidates(): HTMLElement[] {
  return [...document.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => {
    if (el.closest("[inert], [aria-hidden='true']")) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== "hidden";
  });
}

/** Where the first press goes: `start` if it's on the page, otherwise the first thing there is. */
function startAt(start?: string): HTMLElement | null {
  const all = candidates();
  return (start ? all.find((el) => el.matches(start)) : undefined) ?? all[0] ?? null;
}

/**
 * The closest element in that direction: it must start past `from`'s edge, and one straight ahead beats one off to
 * the side (the sideways distance counts double).
 */
export function nearest(from: HTMLElement, direction: Direction): HTMLElement | null {
  const a = from.getBoundingClientRect();
  let best: HTMLElement | null = null;
  let bestScore = Infinity;
  for (const el of candidates()) {
    if (el === from || el.contains(from) || from.contains(el)) continue;
    const b = el.getBoundingClientRect();
    let ahead: number;
    let aside: number;
    if (direction === "down" || direction === "up") {
      ahead = direction === "down" ? b.top - a.bottom : a.top - b.bottom;
      aside = Math.max(0, b.left - a.right, a.left - b.right);
    } else {
      ahead = direction === "right" ? b.left - a.right : a.left - b.right;
      aside = Math.max(0, b.top - a.bottom, a.top - b.bottom);
    }
    // (A little overlap is fine: boxes side by side can touch.)
    if (ahead < -2) continue;
    const score = Math.max(0, ahead) + aside * 2;
    if (score < bestScore) {
      best = el;
      bestScore = score;
    }
  }
  return best;
}
