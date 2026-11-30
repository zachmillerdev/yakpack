// Workarounds for phone browsers after the on-screen keyboard closes.
import { useEffect, type RefObject } from "react";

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

/**
 * Phones scroll further than they need to when the keyboard opens for a box, pushing the top of the page off screen.
 * While `box` has the focus, scroll back up as far as the page can go with the box still just above the keyboard.
 * (Only when the keyboard opens or changes size, so you can still scroll down yourself while typing.)
 */
export function useKeepTopAboveKeyboard(box: RefObject<HTMLElement | null>, on = true) {
  useEffect(() => {
    const vv = window.visualViewport;
    if (!on || !vv) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const fit = () => {
      const el = box.current;
      if (!el || document.activeElement !== el) return;
      const top = window.scrollY + vv.offsetTop;
      const bottom = el.getBoundingClientRect().bottom + window.scrollY + 12;
      const best = Math.max(0, bottom - vv.height);
      if (top > best + 1) window.scrollTo(0, best);
    };
    const soon = () => {
      fit();
      // Once more after the keyboard's opening animation (and the phone's own scrolling) has finished.
      clearTimeout(timer);
      timer = setTimeout(fit, 350);
    };
    vv.addEventListener("resize", soon);
    const el = box.current;
    el?.addEventListener("focus", soon);
    return () => {
      vv.removeEventListener("resize", soon);
      el?.removeEventListener("focus", soon);
      clearTimeout(timer);
    };
  }, [box, on]);
}
