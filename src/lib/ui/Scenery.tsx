import type { ReactNode } from "react";
import styles from "./Scenery.module.css";

/**
 * What's behind a game's pages on a computer: one place, seen from one side, with its sky (or its wall) as the page's
 * background and its ground along the bottom. It stays put as the page scrolls, and nothing in it can be tapped.
 *
 * The drawing's 1440 × 900 and fills the window from the bottom up. The cards cover the middle 860, so what matters most
 * is at the sides or in the bottom 250. The page around it needs `isolation: isolate` and `data-scenery`, which gives
 * text straight on the page (RoomFooter, NextBar) something solid behind it.
 */
export default function Scenery({ className, children }: { className: string | undefined; children: ReactNode }) {
  return (
    <div className={`${styles.scenery} ${className}`} aria-hidden="true">
      <svg viewBox="0 0 1440 900" preserveAspectRatio="xMidYMax slice">
        {children}
      </svg>
    </div>
  );
}
