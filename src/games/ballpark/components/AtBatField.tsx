import { useEffect, useRef } from "react";
import type { AtBat } from "../atBat";
import { play } from "../../../lib/sound";
import styles from "./AtBatField.module.css";

/** Where each at-bat's ball starts and lands (in the field's 640×150 drawing), how high it flies, and for how long. */
const FLIGHTS: Record<AtBat, { from: [number, number]; to: [number, number]; peak: number; ms: number }> = {
  // A pitch from the mound straight into the catcher's mitt.
  K: { from: [600, 96], to: [56, 104], peak: 6, ms: 450 },
  "1B": { from: [44, 108], to: [250, 114], peak: 40, ms: 650 },
  "2B": { from: [44, 108], to: [390, 114], peak: 62, ms: 850 },
  "3B": { from: [44, 108], to: [532, 114], peak: 78, ms: 1050 },
  // Over the fence and out of sight.
  HR: { from: [44, 108], to: [700, 30], peak: 100, ms: 1250 },
};

interface Props {
  result: AtBat;
  /** Called once when the ball lands, straight away with reduced motion. Keep it the same function between renders. */
  onLanded: () => void;
}

/**
 * Your at-bat, for the answer reveal: a side view of the field with home plate on the left and the fence on the right.
 * The ball flies as far as the hit (a single, double, triple, or over the fence), or a strikeout's pitch goes into the
 * catcher's mitt.
 */
export default function AtBatField({ result, onLanded }: Props) {
  const ball = useRef<SVGGElement>(null);
  const shadow = useRef<SVGEllipseElement>(null);

  useEffect(() => {
    const { from, to, peak, ms } = FLIGHTS[result];
    const place = (t: number) => {
      const x = from[0] + (to[0] - from[0]) * t;
      const y = from[1] + (to[1] - from[1]) * t - 4 * peak * t * (1 - t);
      // Bigger at the top of its flight, as if coming towards you.
      const size = 1 + 0.45 * Math.sin(Math.PI * t) * (result === "K" ? 0 : 1);
      ball.current?.setAttribute("transform", `translate(${x} ${y}) scale(${size})`);
      shadow.current?.setAttribute("cx", String(Math.min(x, 596)));
      shadow.current?.setAttribute("rx", String(3 + 6 * t));
    };
    // The crack of the bat as the ball takes off, or for a strikeout, the pitch into the mitt (timed to the catch).
    play(result === "K" ? "strike" : "batCrack");
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      place(1);
      onLanded();
      return;
    }
    const start = performance.now();
    let frame = requestAnimationFrame(function tick(now) {
      const t = Math.min(1, (now - start) / ms);
      place(t);
      if (t < 1) frame = requestAnimationFrame(tick);
      else onLanded();
    });
    return () => cancelAnimationFrame(frame);
  }, [result, onLanded]);

  return (
    <svg className={styles.field} viewBox="0 0 640 150" aria-hidden="true" data-result={result}>
      <rect className={styles.sky} width="640" height="150" rx="10" />
      <rect className={styles.grass} y="118" width="640" height="32" />
      {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
        <rect key={i} className={styles.stripe} x={i * 80} y="118" width="40" height="32" />
      ))}
      <path className={styles.dirt} d="M0 118 H150 V150 H0 Z" />
      <path className={styles.plate} d="M36 118 l8 -5 l8 5 z" />
      {(
        [
          ["1B", 250],
          ["2B", 390],
          ["3B", 532],
        ] as const
      ).map(([label, x]) => (
        <g key={label}>
          <line className={styles.tick} x1={x} y1="121" x2={x} y2="127" />
          <text className={styles.label} x={x} y="141" textAnchor="middle">
            {label}
          </text>
        </g>
      ))}
      <rect className={styles.fence} x="600" y="70" width="14" height="48" />
      <rect className={styles.fenceTop} x="600" y="66" width="14" height="5" />
      <text className={styles.label} x="607" y="60" textAnchor="middle">
        HR
      </text>
      {result === "K" && <circle className={`${styles.mitt} ${styles.grow}`} cx="50" cy="108" r="11" />}
      <ellipse ref={shadow} className={styles.shadow} cx={FLIGHTS[result].from[0]} cy="119" rx="3" ry="1.4" />
      <g ref={ball} transform={`translate(${FLIGHTS[result].from[0]} ${FLIGHTS[result].from[1]})`}>
        <g className={styles.grow}>
          <circle className={styles.ball} r="6" />
          <path className={styles.seam} d="M-3 -4.8 q3 4.8 0 9.6" />
          <path className={styles.seam} d="M3 -4.8 q-3 4.8 0 9.6" />
        </g>
      </g>
    </svg>
  );
}
