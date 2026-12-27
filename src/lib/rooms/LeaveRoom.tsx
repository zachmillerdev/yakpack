import { useEffect, useRef, type ReactNode } from "react";

/** How long Leave ignores taps after it moves: longer than the gap in a double tap. */
const SETTLE_MS = 600;
const LOOK_EVERY_MS = 100;
/** Smaller moves can't bring it under a finger that was on something else. */
const MOVED_PX = 8;

/**
 * A room's Leave button, at the bottom of the page in every game. When the page gets shorter (a bet's in, an answer's
 * judged), it moves up, maybe right under the finger that tapped, and a double tap would leave the room. So a tap just
 * after it moves does nothing. The keyboard isn't pointing at a place, so it always works.
 */
export default function LeaveRoom({
  onLeave,
  className,
  title,
  children = "Leave room",
}: {
  onLeave: () => void;
  className?: string;
  title?: string;
  children?: ReactNode;
}) {
  const button = useRef<HTMLButtonElement>(null);
  const seen = useRef({ y: 0, movedAt: 0 });
  const look = () => {
    if (!button.current) return;
    // Where it is on the page, not the screen: scrolling to it isn't it moving.
    const y = button.current.getBoundingClientRect().top + window.scrollY;
    if (Math.abs(y - seen.current.y) > MOVED_PX) seen.current = { y, movedAt: performance.now() };
  };
  useEffect(() => {
    look();
    const id = setInterval(look, LOOK_EVERY_MS);
    return () => clearInterval(id);
  }, []);
  return (
    <button
      ref={button}
      className={className}
      type="button"
      title={title}
      onClick={(e) => {
        look();
        if (e.detail === 0 || performance.now() - seen.current.movedAt > SETTLE_MS) onLeave();
      }}
    >
      {children}
    </button>
  );
}
