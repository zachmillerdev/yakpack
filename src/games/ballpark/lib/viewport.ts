// Workarounds for phone browsers after the on-screen keyboard closes.

/**
 * iPhones have a bug: after the keyboard closes, buttons pinned to the screen (position: fixed, like the
 * Next question bar) still draw in the right place, but taps on them land somewhere else until the page is
 * scrolled. Scrolling by 1px and back makes the browser line them up again, without visibly moving anything.
 */
export function nudgeScroll(): void {
  const y = window.scrollY;
  const max = document.documentElement.scrollHeight - window.innerHeight;
  if (max < 1) {
    window.scrollTo(0, 0);
    return;
  }
  window.scrollTo(0, y >= 1 ? y - 1 : y + 1);
  requestAnimationFrame(() => window.scrollTo(0, Math.min(y, max)));
}

/** If the page is scrolled past its end (phones can leave it there when the keyboard closes), scroll back. */
export function clampScroll(): void {
  const max = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
  if (window.scrollY > max) window.scrollTo(0, max);
}
