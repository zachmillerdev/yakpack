import { useEffect, useRef, type ReactNode } from "react";
import type { AtBat } from "../atBat";
import { play } from "../../../lib/sound";
import styles from "./AtBatField.module.css";

/** The outfield fence's left edge, in the field's 640×150 drawing. The bleachers are behind it. */
const FENCE = 520;

interface Flight {
  from: [number, number];
  to: [number, number];
  /** How high the ball flies above the straight line between `from` and `to`. */
  peak: number;
  ms: number;
  /** After landing, a small hop: how far across, how high, and for how long. */
  hop?: { dx: number; dy: number; peak: number; ms: number };
}

/** Where each at-bat's ball starts and lands, how high it flies, and for how long. */
const FLIGHTS: Record<AtBat, Flight> = {
  // A pitch from the mound straight into the catcher's mitt.
  K: { from: [480, 96], to: [56, 104], peak: 6, ms: 450 },
  "1B": { from: [44, 108], to: [217, 114], peak: 40, ms: 650 },
  "2B": { from: [44, 108], to: [338, 114], peak: 62, ms: 850 },
  "3B": { from: [44, 108], to: [461, 114], peak: 78, ms: 1050 },
  // Over the fence and into the bleachers, where it hops up a row and stays.
  HR: { from: [44, 108], to: [590, 82], peak: 100, ms: 1250, hop: { dx: 18, dy: -12, peak: 10, ms: 320 } },
};

/** How much sky is drawn above the 640×150 field (in the same units), so a hit has room to fly high. */
const SKY = 160;
/**
 * Hits fly this much higher than their `peak`, to use that sky: more on phones, less on wide screens, where the field
 * is cut down to a shorter strip (AtBatField.module.css) and a home run would otherwise leave the top. A strikeout's
 * pitch stays flat.
 */
const LIFT = { narrow: 1.8, wide: 1.3 };

/** The bleachers: four rows of seats rising behind the fence. */
const ROWS = [0, 1, 2, 3].map((r) => ({ x: FENCE + 14 + r * 14, y: 118 - r * 14 }));

interface Props {
  result: AtBat;
  /** Called once when the ball lands, straight away with reduced motion. Keep it the same function between renders. */
  onLanded: () => void;
}

/**
 * Your at-bat, for the answer reveal: a side view of the field with home plate on the left, the fence on the right and
 * the bleachers behind it. The ball flies as far as the hit (a single, double, triple, or over the fence into the
 * stands, where it stays), or a strikeout's pitch goes into the catcher's mitt.
 */
export default function AtBatField({ result, onLanded }: Props) {
  const ball = useRef<SVGGElement>(null);
  const shadow = useRef<SVGEllipseElement>(null);

  useEffect(() => {
    const { from, to, peak, ms, hop } = FLIGHTS[result];
    const total = ms + (hop?.ms ?? 0);
    const lift = result === "K" ? 1 : window.matchMedia("(max-width: 680px)").matches ? LIFT.narrow : LIFT.wide;
    /** The ball `elapsed` milliseconds after it's hit (or pitched). */
    const place = (elapsed: number) => {
      let x: number;
      let y: number;
      let size: number;
      if (elapsed <= ms || !hop) {
        const t = Math.min(1, elapsed / ms);
        x = from[0] + (to[0] - from[0]) * t;
        y = from[1] + (to[1] - from[1]) * t - 4 * peak * lift * t * (1 - t);
        // Bigger at the top of its flight, as if coming towards you, then smaller as it lands far away in the stands.
        size = result === "K" ? 1 : 1 + 0.45 * Math.sin(Math.PI * t) - (hop ? 0.25 * t : 0);
      } else {
        const t = Math.min(1, (elapsed - ms) / hop.ms);
        x = to[0] + hop.dx * t;
        y = to[1] + hop.dy * t - 4 * hop.peak * t * (1 - t);
        size = 0.75;
      }
      ball.current?.setAttribute("transform", `translate(${x} ${y}) scale(${size})`);
      // The shadow runs along the grass, and there's none once the ball is over the fence.
      shadow.current?.setAttribute("cx", String(x));
      shadow.current?.setAttribute("rx", String(3 + 6 * Math.min(1, elapsed / ms)));
      shadow.current?.setAttribute("opacity", x > FENCE ? "0" : "0.4");
    };
    // The crack of the bat as the ball takes off, or for a strikeout, the pitch into the mitt (timed to the catch).
    play(result === "K" ? "strike" : "batCrack");
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      place(total);
      onLanded();
      return;
    }
    const start = performance.now();
    let frame = requestAnimationFrame(function tick(now) {
      const elapsed = Math.min(total, now - start);
      place(elapsed);
      if (elapsed < total) frame = requestAnimationFrame(tick);
      else onLanded();
    });
    return () => cancelAnimationFrame(frame);
  }, [result, onLanded]);

  return (
    <Field data-result={result}>
      {result === "K" && <circle className={`${styles.mitt} ${styles.grow}`} cx="50" cy="108" r="11" />}
      <ellipse ref={shadow} className={styles.shadow} cx={FLIGHTS[result].from[0]} cy="119" rx="3" ry="1.4" />
      <g ref={ball} transform={`translate(${FLIGHTS[result].from[0]} ${FLIGHTS[result].from[1]})`}>
        <g className={styles.grow}>
          <circle className={styles.ball} r="6" />
          <path className={styles.seam} d="M-3 -4.8 q3 4.8 0 9.6" />
          <path className={styles.seam} d="M3 -4.8 q-3 4.8 0 9.6" />
        </g>
      </g>
    </Field>
  );
}

/**
 * The empty field, waiting under the guess box while you answer: no ball yet, as a hit and a strikeout's pitch start
 * in different places.
 */
export function WaitingField() {
  return (
    <Field>
      <text className={styles.waiting} x="320" y="20" textAnchor="middle" dominantBaseline="central">
        Batter up
      </text>
    </Field>
  );
}

/**
 * The Daily card's picture (DailyCard.tsx): the field, a double's arc out to the outfield, and the call. Still.
 */
export function FieldArt({ className }: { className?: string }) {
  const { from, to, peak } = FLIGHTS["2B"];
  const mid = (from[0] + to[0]) / 2;
  // A quadratic curve through the arc's peak (its control point is twice as high as the peak above the line). Kept
  // low (no LIFT), so the card can crop the picture to a short strip at any width.
  const path = `M${from[0]} ${from[1]} Q ${mid} ${(from[1] + to[1]) / 2 - 2 * peak} ${to[0]} ${to[1]}`;
  return (
    <Field className={className}>
      <path className={styles.arc} d={path} />
      <g transform={`translate(${to[0]} ${to[1]})`}>
        <g className={styles.grow}>
          <circle className={styles.ball} r="6" />
          <path className={styles.seam} d="M-3 -4.8 q3 4.8 0 9.6" />
          <path className={styles.seam} d="M3 -4.8 q-3 4.8 0 9.6" />
        </g>
      </g>
      <text className={styles.artCall} x="440" y="58" textAnchor="middle">
        Double!
      </text>
    </Field>
  );
}

/**
 * The field itself, side on, with plenty of sky: home plate on the left, the fence on the right, the bleachers behind
 * it. No labels. On wide screens some of the sky is cut off at the top (AtBatField.module.css).
 */
function Field({ children, className = "", ...rest }: { children?: ReactNode; className?: string; "data-result"?: string }) {
  return (
    <svg
      className={`${styles.field} ${className}`}
      viewBox={`0 ${-SKY} 640 ${150 + SKY}`}
      preserveAspectRatio="xMidYMax slice"
      aria-hidden="true"
      {...rest}
    >
      <rect className={styles.sky} y={-SKY} width="640" height={150 + SKY} />
      <rect className={styles.grass} y="118" width={FENCE} height="32" />
      {[0, 1, 2, 3, 4, 5, 6].map((i) => (
        <rect key={i} className={styles.stripe} x={i * 80} y="118" width={Math.min(40, FENCE - i * 80)} height="32" />
      ))}
      {ROWS.map((row, r) => (
        <g key={r}>
          <rect className={r % 2 ? styles.rowDark : styles.rowLight} x={row.x} y={row.y} width={640 - row.x} height={150 - row.y} />
          {Array.from({ length: Math.floor((632 - row.x - 6) / 11) + 1 }, (_, i) => (
            <circle key={i} className={styles.seat} cx={row.x + 6 + i * 11} cy={row.y - 6} r="3.2" />
          ))}
        </g>
      ))}
      <path className={styles.dirt} d="M0 118 H150 V150 H0 Z" />
      <path className={styles.plate} d="M36 118 l8 -5 l8 5 z" />
      <rect className={styles.fence} x={FENCE} y="70" width="14" height="80" />
      <rect className={styles.fenceTop} x={FENCE} y="66" width="14" height="5" />
      {children}
    </svg>
  );
}
