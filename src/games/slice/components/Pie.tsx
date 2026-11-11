import type { PublicAnswer, PublicPlayer } from "../protocol";
import { PLAYER_COLORS } from "../protocol";
import styles from "./Pie.module.css";

interface Props {
  answers: PublicAnswer[];
  players: PublicPlayer[];
  /** The category is over: show the answers nobody found, in grey. */
  revealed?: boolean;
}

const R = 88; // slice radius, in a 200×200 box centred on (100, 100)

function point(angle: number, r: number): [number, number] {
  // 0 is 12 o'clock, going clockwise.
  return [100 + r * Math.sin(angle), 100 - r * Math.cos(angle)];
}

function slicePath(start: number, end: number): string {
  const [x1, y1] = point(start, R);
  const [x2, y2] = point(end, R);
  const large = end - start > Math.PI ? 1 : 0;
  return `M100 100 L${x1.toFixed(2)} ${y1.toFixed(2)} A${R} ${R} 0 ${large} 1 ${x2.toFixed(2)} ${y2.toFixed(2)} Z`;
}

/**
 * The category as a pie: one slice per answer, sized by its points, biggest first from 12 o'clock. A found slice
 * is filled in the color of whoever found it.
 */
export default function Pie({ answers, players, revealed }: Props) {
  const colorOf = new Map(players.map((p) => [p.id, PLAYER_COLORS[p.color % PLAYER_COLORS.length]]));
  let angle = 0;
  const slices = answers.map((a, i) => {
    const start = angle;
    const sweep = (a.points / 100) * Math.PI * 2;
    angle += sweep;
    const [lx, ly] = point(start + sweep / 2, R * (sweep < 0.5 ? 0.72 : 0.62));
    const fill = a.foundBy ? (colorOf.get(a.foundBy) ?? "#999") : undefined;
    return { a, i, start, end: angle, sweep, lx, ly, fill };
  });

  return (
    <svg className={styles.pie} viewBox="0 0 200 200" role="img" aria-label="Pie chart of the answers">
      <circle className={styles.crust} cx="100" cy="100" r={R + 6} />
      {slices.map(({ a, i, start, end, fill }) => (
        <path
          key={`${i}-${a.foundBy ?? ""}`}
          className={`${styles.slice} ${fill ? styles.found : revealed ? styles.missed : styles.empty}`}
          style={fill ? { fill } : undefined}
          d={slicePath(start, end)}
        />
      ))}
      {slices.map(({ a, i, sweep, lx, ly, fill }) =>
        sweep > 0.28 ? (
          <text
            key={i}
            className={`${styles.points} ${fill ? styles.pointsOnColor : ""}`}
            x={lx}
            y={ly}
            textAnchor="middle"
            dominantBaseline="central"
          >
            {a.points}
          </text>
        ) : null,
      )}
    </svg>
  );
}

/** The answers as a list, in the same order as the pie: points, the answer once found, and who found it. */
export function AnswerList({ answers, players, revealed }: Props) {
  const byId = new Map(players.map((p) => [p.id, p]));
  return (
    <ol className={styles.list}>
      {answers.map((a, i) => {
        const finder = a.foundBy ? byId.get(a.foundBy) : undefined;
        const color = finder ? PLAYER_COLORS[finder.color % PLAYER_COLORS.length] : undefined;
        const shown = !!a.label;
        return (
          <li key={i} className={`${styles.row} ${a.foundBy ? styles.rowFound : revealed ? styles.rowMissed : ""}`}>
            <span className={styles.swatch} style={color ? { background: color } : undefined} aria-hidden="true" />
            <span className={styles.answer}>
              {shown ? (
                <>
                  <span className={styles.label}>{a.label}</span>
                  {a.valueText && <span className={styles.value}>{a.valueText}</span>}
                </>
              ) : (
                <span className={styles.hidden}>?</span>
              )}
            </span>
            <span className={styles.by}>{finder ? finder.name : revealed && !a.foundBy ? "Nobody" : ""}</span>
            <span className={styles.pts}>{a.points}</span>
          </li>
        );
      })}
    </ol>
  );
}
