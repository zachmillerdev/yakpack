import { useLayoutEffect } from "react";
import { useLocation, useNavigationType } from "react-router";

/**
 * Start each new page at the top. The browser keeps the scroll position when the app switches pages itself, so
 * tapping a game card halfway down /games would otherwise open the game halfway down. Back and forward (POP) are
 * left alone, so the browser can put you back where you were. Only the path counts: changing the query string
 * (like ?room=CODE when joining a room) doesn't scroll.
 */
export default function ScrollToTop() {
  const { pathname } = useLocation();
  const navigationType = useNavigationType();
  useLayoutEffect(() => {
    if (navigationType !== "POP") window.scrollTo(0, 0);
  }, [pathname, navigationType]);
  return null;
}
