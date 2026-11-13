import { useEffect, useRef, useState, type CSSProperties } from "react";
import styles from "./Hearts.module.css";

// Mirror-symmetric about x = 12.
const HEART = "M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z";

/**
 * A row of hearts: full ones for lives left, empty ones for lives lost. When a life is lost, that heart cracks in
 * two, the halves tumble away and the row shakes, so everyone notices.
 */
export default function Hearts({ left, total, size = "small" }: { left: number; total: number; size?: "small" | "medium" | "large" }) {
  const previous = useRef(left);
  const [lost, setLost] = useState<number | null>(null);
  useEffect(() => {
    if (left < previous.current) {
      setLost(left); // the index of the heart that just emptied
      const t = setTimeout(() => setLost(null), 1100);
      previous.current = left;
      return () => clearTimeout(t);
    }
    previous.current = left;
  }, [left]);

  return (
    <span
      className={`${styles.hearts} ${size === "large" ? styles.large : size === "medium" ? styles.medium : ""} ${lost != null ? styles.shake : ""}`}
      role="img"
      aria-label={`${left} of ${total} ${total === 1 ? "life" : "lives"} left`}
    >
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className={styles.slot}>
          <svg viewBox="0 0 24 24" className={`${styles.heart} ${i < left ? styles.full : styles.empty} ${i === lost ? styles.appear : ""}`} aria-hidden="true">
            <path d={HEART} />
          </svg>
          {i === lost && (
            // The lost heart cracks down the middle and its two halves tumble away.
            <>
              <svg viewBox="0 0 24 24" className={`${styles.heart} ${styles.full} ${styles.half} ${styles.halfLeft}`} aria-hidden="true">
                <path d={HEART} />
              </svg>
              <svg viewBox="0 0 24 24" className={`${styles.heart} ${styles.full} ${styles.half} ${styles.halfRight}`} aria-hidden="true">
                <path d={HEART} />
              </svg>
            </>
          )}
        </span>
      ))}
    </span>
  );
}

/**
 * Your own life lost, big, in the middle of the screen: a giant heart cracks in two and the halves fall away, over
 * a red flash. It doesn't block anything (taps go through) and is gone in about a second and a half.
 */
export function HeartLossBurst({ left }: { left: number }) {
  const previous = useRef(left);
  const [burst, setBurst] = useState<{ id: number; out: boolean } | null>(null);
  const area = useVisibleArea(burst != null);
  useEffect(() => {
    if (left < previous.current) {
      setBurst({ id: Date.now(), out: left === 0 });
      const t = setTimeout(() => setBurst(null), 1600);
      previous.current = left;
      return () => clearTimeout(t);
    }
    previous.current = left;
  }, [left]);
  if (!burst) return null;
  return (
    <div key={burst.id} className={styles.burst} style={area} aria-hidden="true">
      <div className={styles.burstHeart}>
        <svg viewBox="0 0 24 24" className={`${styles.burstHalf} ${styles.burstLeft}`}>
          <path d={HEART} />
        </svg>
        <svg viewBox="0 0 24 24" className={`${styles.burstHalf} ${styles.burstRight}`}>
          <path d={HEART} />
        </svg>
      </div>
      <p className={styles.burstText}>{burst.out ? "Out of lives" : "−1 life"}</p>
    </div>
  );
}

/**
 * The part of the page that's actually on screen. On a phone with the keyboard open, a fixed element covering the
 * whole page is centred on the full page height, so its middle can end up behind the keyboard; this keeps the
 * burst in the visible part instead. Elsewhere it's just the window.
 */
function useVisibleArea(active: boolean): CSSProperties | undefined {
  const read = (): CSSProperties | undefined => {
    const vv = typeof window !== "undefined" ? window.visualViewport : null;
    return vv ? { top: vv.offsetTop, left: vv.offsetLeft, width: vv.width, height: vv.height, right: "auto", bottom: "auto" } : undefined;
  };
  const [area, setArea] = useState(read);
  useEffect(() => {
    if (!active) return;
    const vv = window.visualViewport;
    const update = () => setArea(read());
    update();
    vv?.addEventListener("resize", update);
    vv?.addEventListener("scroll", update);
    return () => {
      vv?.removeEventListener("resize", update);
      vv?.removeEventListener("scroll", update);
    };
  }, [active]);
  return area;
}
