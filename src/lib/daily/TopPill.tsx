import { topBand } from "./daily";
import styles from "./daily.module.css";

/** "Top 18%", green for the top third, yellow for the middle, red for the bottom. */
export default function TopPill({ top, big = false }: { top: number; big?: boolean }) {
  return <span className={`${styles.pill} ${styles[topBand(top)]} ${big ? styles.bigPill : ""}`}>Top {top}%</span>;
}
