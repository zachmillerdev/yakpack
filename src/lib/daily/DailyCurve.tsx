import { useId } from "react";
import { scoreCurve, type ScoreCounts } from "./daily";
import styles from "./daily.module.css";

/**
 * Everyone's scores as a smooth curve, with yours marked and the area to its left (the players you beat) shaded.
 * `max` is the top score (for Slice: 500 for a whole pie, 100 for a category).
 */
export default function DailyCurve({
  counts,
  score,
  max,
  width = 340,
  height = 120,
}: {
  counts: ScoreCounts;
  score: number;
  max: number;
  width?: number;
  height?: number;
}) {
  const clip = `curve${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const points = scoreCurve(counts, max, undefined, 160);
  const pad = 6;
  const base = height - 18;
  const top = 26;
  const x = (v: number) => pad + (v / max) * (width - pad * 2);
  const y = (v: number) => base - v * (base - top);
  const line = points.map(([px, py], i) => `${i ? "L" : "M"}${x(px).toFixed(1)},${y(py).toFixed(1)}`).join("");
  const area = `${line}L${x(max)},${base}L${x(0)},${base}Z`;
  const heightAt = (v: number) => {
    for (let i = 1; i < points.length; i++) {
      const [x1, y1] = points[i];
      if (x1 >= v) {
        const [x0, y0] = points[i - 1];
        return y0 + (y1 - y0) * ((v - x0) / (x1 - x0 || 1));
      }
    }
    return points[points.length - 1][1];
  };
  const mx = x(score);
  const my = y(heightAt(score));
  // Keep the "You" tag inside the chart at the ends.
  const tagX = Math.min(width - pad - 18, Math.max(pad + 18, mx));

  return (
    <svg className={styles.curve} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`How everyone scored, with you at ${score}`}>
      <defs>
        <clipPath id={clip}>
          <rect x="0" y="0" width={mx} height={height} />
        </clipPath>
      </defs>
      <path d={area} fill="var(--dough, var(--line))" />
      <path d={area} fill="var(--amber)" fillOpacity="0.22" clipPath={`url(#${clip})`} />
      <path d={line} fill="none" stroke="var(--crust, var(--amber))" strokeWidth="2.5" strokeLinejoin="round" />
      <line x1={mx} x2={mx} y1={my} y2={base} stroke="var(--amber)" strokeWidth="2" strokeDasharray="3 3" />
      <circle cx={mx} cy={my} r="6" fill="var(--amber)" stroke="#fff" strokeWidth="2" />
      <g fontFamily="var(--f-display)" fontWeight="600" fontSize="12">
        <rect x={tagX - 18} y={my - 30} width="36" height="20" rx="10" fill="var(--amber)" />
        <text x={tagX} y={my - 16} textAnchor="middle" fill="var(--on-amber, #1d1300)">
          You
        </text>
      </g>
      <g fontFamily="var(--f-mono)" fontSize="10" fill="var(--muted)">
        <text x={x(0)} y={height - 2}>
          0
        </text>
        <text x={x(max / 2)} y={height - 2} textAnchor="middle">
          {max / 2}
        </text>
        <text x={x(max)} y={height - 2} textAnchor="end">
          {max}
        </text>
      </g>
    </svg>
  );
}
