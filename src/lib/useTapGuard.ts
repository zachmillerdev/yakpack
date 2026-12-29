import { useLayoutEffect, useRef, type MouseEvent } from "react";

/** How long taps do nothing after things move: longer than the gap in a double tap, or between aiming and tapping. */
export const SETTLE_MS = 600;

/**
 * For a list that changes by itself (friends' rooms): just after `order` changes, a tap may have been meant for what was
 * there before, so it does nothing. Give the result to the list's onClickCapture. The keyboard isn't pointing at a place,
 * so it always works.
 */
export function useTapGuard(order: string) {
  const was = useRef(order);
  const movedAt = useRef(-SETTLE_MS);
  useLayoutEffect(() => {
    if (was.current === order) return;
    was.current = order;
    movedAt.current = performance.now();
  }, [order]);
  return (e: MouseEvent) => {
    if (e.detail === 0 || performance.now() - movedAt.current > SETTLE_MS) return;
    e.preventDefault();
    e.stopPropagation();
  };
}
