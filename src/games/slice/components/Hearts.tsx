import { useEffect, useRef, useState } from "react";
import styles from "./Hearts.module.css";

const HEART = "M12 21s-7.5-4.6-9.6-9.2C.9 8.4 2.9 4.5 6.6 4.5c2.1 0 3.6 1.2 4.4 2.6.8-1.4 2.3-2.6 4.4-2.6 3.7 0 5.7 3.9 4.2 7.3C19.5 16.4 12 21 12 21z";

/**
 * A row of hearts: full ones for lives left, empty ones for lives lost. When a life is lost, the heart that just
 * emptied pops so everyone notices.
 */
export default function Hearts({ left, total, size = "small" }: { left: number; total: number; size?: "small" | "large" }) {
  const previous = useRef(left);
  const [lost, setLost] = useState<number | null>(null);
  useEffect(() => {
    if (left < previous.current) {
      setLost(left); // the index of the heart that just emptied
      const t = setTimeout(() => setLost(null), 900);
      previous.current = left;
      return () => clearTimeout(t);
    }
    previous.current = left;
  }, [left]);

  return (
    <span
      className={`${styles.hearts} ${size === "large" ? styles.large : ""} ${left === 0 ? styles.out : ""}`}
      role="img"
      aria-label={`${left} of ${total} ${total === 1 ? "life" : "lives"} left`}
    >
      {Array.from({ length: total }, (_, i) => (
        <svg key={i} viewBox="0 0 24 24" className={`${styles.heart} ${i < left ? styles.full : styles.empty} ${i === lost ? styles.pop : ""}`} aria-hidden="true">
          <path d={HEART} />
        </svg>
      ))}
    </span>
  );
}
