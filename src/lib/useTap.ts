import { useRef, type PointerEvent } from "react";

/**
 * Props for a button that must respond to the first tap on phones. iPhones sometimes swallow the `click`
 * after the keyboard has been open, so on touchscreens this also acts on `pointerup` (which doesn't fire
 * when the touch turns into a scroll). Whichever comes first wins; the other is ignored.
 */
export function useTap(action: () => void) {
  const last = useRef(0);
  const run = () => {
    const now = Date.now();
    if (now - last.current < 600) return;
    last.current = now;
    action();
  };
  return {
    onClick: run,
    onPointerUp: (e: PointerEvent) => {
      if (e.pointerType !== "mouse") run();
    },
  };
}
