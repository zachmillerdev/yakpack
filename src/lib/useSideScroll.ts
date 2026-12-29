import { useCallback, useEffect, useRef, useState } from "react";

/**
 * A list that scrolls sideways once it doesn't all fit: which sides have more, and scrolling to it with arrow buttons.
 */
export function useSideScroll() {
  const list = useRef<HTMLUListElement>(null);
  const [more, setMore] = useState({ left: false, right: false });
  const measure = useCallback(() => {
    const el = list.current;
    if (!el) return;
    const left = el.scrollLeft > 2;
    const right = el.scrollLeft + el.clientWidth < el.scrollWidth - 2;
    setMore((m) => (m.left === left && m.right === right ? m : { left, right }));
  }, []);
  // After every update: what's in it may have changed, or got wider.
  useEffect(measure);
  useEffect(() => {
    const el = list.current;
    if (!el) return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [measure]);
  const scrollBy = (direction: number) => {
    const el = list.current;
    if (el) el.scrollBy({ left: direction * el.clientWidth * 0.8 });
  };
  return { list, more, measure, scrollBy };
}
