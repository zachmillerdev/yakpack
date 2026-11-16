import { useEffect, useRef, useState, type CSSProperties } from "react";
import type { PublicPlayer } from "../protocol";
import styles from "./Hearts.module.css";

// Mirror-symmetric about x = 12.
const HEART =
  "M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z";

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
          <svg
            viewBox="0 0 24 24"
            className={`${styles.heart} ${i < left ? styles.full : styles.empty} ${i === lost ? styles.appear : ""}`}
            aria-hidden="true"
          >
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
 * A life lost by anyone, big, in the middle of everyone's screen: a giant heart cracks in two and the halves fall
 * away, over a red flash. It names the player unless it's you. It doesn't block anything (taps go through) and is
 * gone in about a second.
 */
export function HeartLossBurst({ lives, players, you }: { lives: Record<string, number>; players: PublicPlayer[]; you: string }) {
  const previous = useRef(lives);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [burst, setBurst] = useState<{ id: number; text: string } | null>(null);
  const area = useVisibleArea(burst != null);
  useEffect(() => {
    const before = previous.current;
    previous.current = lives;
    // Only drops count: someone joining mid-category arrives with a full set and isn't in `before`.
    const lost = Object.keys(lives).find((id) => before[id] != null && lives[id] < before[id]);
    if (!lost) return;
    const out = lives[lost] === 0;
    const name = players.find((p) => p.id === lost)?.name ?? "";
    const text = lost === you ? (out ? "Out of hearts" : "−1 heart") : out ? `${name} is out` : `${name} −1 heart`;
    setBurst({ id: Date.now(), text });
    // A new state arrives with every guess, so the timer lives in a ref rather than being reset by each update.
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setBurst(null), 1100);
  }, [lives, players, you]);
  useEffect(() => () => clearTimeout(timer.current), []);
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
      <p className={styles.burstText}>{burst.text}</p>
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
