import type { ReactNode } from "react";
import styles from "./Scenery.module.css";

/**
 * What's behind a game's pages on a computer: one place, seen from one side, with its sky (or its wall) as the page's
 * background and its ground along the bottom. It stays put as the page scrolls, and nothing in it can be tapped.
 *
 * The drawing's 1440 × 900 and fills the window from the bottom up. The cards and the buttons under them cover the middle
 * 860, so what matters most is at the sides (the outer 230), and the middle only has the ground, in the bottom 50: the
 * page's last buttons end above that. All of it's in shades close to the page's own colour. The page around it needs `isolation:
 * isolate` and `data-scenery`, which gives text straight on the page (RoomFooter, NextBar) something solid behind it.
 *
 * A window that isn't as wide for its height, like a tablet's, cuts off the sides: `left` and `right` are what stays by
 * its own edge there.
 */
export default function Scenery({
  className,
  children,
  left,
  right,
}: {
  className: string | undefined;
  children: ReactNode;
  left?: ReactNode;
  right?: ReactNode;
}) {
  return (
    <div className={`${styles.scenery} ${className}`} aria-hidden="true">
      <svg viewBox="0 0 1440 900" preserveAspectRatio="xMidYMax slice">
        {children}
      </svg>
      {left && (
        <svg viewBox="0 0 1440 900" preserveAspectRatio="xMinYMax slice">
          {left}
        </svg>
      )}
      {right && (
        <svg viewBox="0 0 1440 900" preserveAspectRatio="xMaxYMax slice">
          {right}
        </svg>
      )}
    </div>
  );
}
