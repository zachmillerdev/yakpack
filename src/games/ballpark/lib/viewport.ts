// Workarounds for phone browsers after the on-screen keyboard closes.
import { useEffect } from "react";

/** If the page is scrolled past its end (phones can leave it there when the keyboard closes), scroll back. */
export function clampScroll(): void {
  const max = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
  if (window.scrollY > max) window.scrollTo(0, max);
}

/**
 * Phones scroll the page up to make room for the keyboard, and when the keyboard closes they can leave it
 * scrolled past the end of the page. When the visible area changes size, scroll back to the real bottom.
 */
export function useFixScrollAfterKeyboard() {
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const onResize = () => {
      clampScroll();
      // Once more after the keyboard's closing animation has finished.
      clearTimeout(timer);
      timer = setTimeout(clampScroll, 350);
    };
    vv.addEventListener("resize", onResize);
    return () => {
      vv.removeEventListener("resize", onResize);
      clearTimeout(timer);
    };
  }, []);
}
