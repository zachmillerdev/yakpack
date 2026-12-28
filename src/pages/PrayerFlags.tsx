import type { CSSProperties } from "react";
import styles from "./YakPack.module.css";

// Enough to span a very wide screen; the rest are cut off.
const FLAG_COUNT = 120;

export function PrayerFlags() {
  return (
    <div className={styles.flags} aria-hidden="true">
      {Array.from({ length: FLAG_COUNT }, (_, i) => (
        // Its place in the string, so a gust reaches each flag a moment after the one before.
        <span key={i} style={{ "--i": i } as CSSProperties} />
      ))}
    </div>
  );
}
