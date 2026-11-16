import { useEffect, useRef } from "react";

/**
 * Scroll to the top when `key` changes (but not on the first render). A room's screens share one page, so without
 * this a new screen (the game starting, a new question) opens wherever the last one was scrolled to, which on a
 * phone can hide the top of it.
 */
export function useScrollToTopOn(key: unknown): void {
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    window.scrollTo(0, 0);
  }, [key]);
}
