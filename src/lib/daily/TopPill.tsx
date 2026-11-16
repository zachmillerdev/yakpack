import { topBand } from "./daily";
import styles from "./daily.module.css";

/** "Top 18%", green for the top third, yellow for the middle, red for the bottom. */
export default function TopPill({ top, big = false }: { top: number | null; big?: boolean }) {
  // Null: the first one to play, with nobody to compare against yet.
  return (
    <span className={`${styles.pill} ${styles[topBand(top)]} ${big ? styles.bigPill : ""}`}>
      {top == null ? "First to play" : `Top ${top}%`}
    </span>
  );
}
