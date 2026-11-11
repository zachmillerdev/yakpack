// Workarounds for phone browsers after the on-screen keyboard closes.

/** If the page is scrolled past its end (phones can leave it there when the keyboard closes), scroll back. */
export function clampScroll(): void {
  const max = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
  if (window.scrollY > max) window.scrollTo(0, max);
}
