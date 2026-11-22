// The 3-2-1 countdown at the start of a game (see useCountdown), on phones and on a TV: the first category, so
// everyone can read it, and a big number.
import type { PublicCategory } from "../protocol";
import styles from "./Slice.module.css";

export default function Countdown({ category, count, tv = false }: { category: PublicCategory; count: number; tv?: boolean }) {
  return (
    <div className={`${styles.countdown} ${tv ? styles.countdownTv : ""}`} role="timer" aria-label={`Starting in ${count}`}>
      <span className={styles.countdownLabel}>First category</span>
      <h2 className={styles.countdownTitle}>{category.title}</h2>
      {category.note && <p className={styles.note}>{category.note}</p>}
      <span key={count} className={styles.countdownNumber} aria-hidden="true">
        {count}
      </span>
    </div>
  );
}
