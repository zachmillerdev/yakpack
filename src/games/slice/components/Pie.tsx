import type { PublicAnswer, PublicPlayer } from "../protocol";
import { PLAYER_COLORS } from "../protocol";
import styles from "./Pie.module.css";

interface Props {
  answers: PublicAnswer[];
  /** How many answers are still hidden (their sizes aren't known). */
  remaining: number;
  players: PublicPlayer[];
  /** The category is over: show the answers nobody found, in grey. */
  revealed?: boolean;
  /** Put a short name on each found slice big enough to hold it (while playing, so you can see what's found). */
  names?: boolean;
  /** The answers are people: their short name is the surname. */
  people?: boolean;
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
 * The category as a pie. Found answers are slices sized by their points, in the color of whoever found them,
 * clockwise from 12 o'clock. The rest of the pie stays whole until the category is over, so it doesn't give away
 * how big the hidden answers are. Once it's over, every answer is its own slice.
 */
export default function Pie({ answers, remaining, players, revealed, names, people }: Props) {
  const colorOf = new Map(players.map((p) => [p.id, PLAYER_COLORS[p.color % PLAYER_COLORS.length]]));
  let angle = 0;
  const slices = answers.map((a, i) => {
    const start = angle;
    const sweep = (a.points / 100) * Math.PI * 2;
    angle += sweep;
    const [lx, ly] = point(start + sweep / 2, R * (sweep < 0.5 ? 0.72 : 0.62));
    const fill = a.foundBy ? (colorOf.get(a.foundBy) ?? "#999") : undefined;
    const name = names && fill ? sliceName(a.label, a.points, !!people) : null;
    return { a, i, start, end: angle, sweep, lx, ly, fill, name };
  });

  // The hidden answers, as one undivided piece of pie.
  const rest = remaining > 0 ? Math.PI * 2 - angle : 0;
  const [qx, qy] = point(angle + rest / 2, rest > Math.PI * 1.9 ? 0 : R * 0.55);

  return (
    <svg className={styles.pie} viewBox="0 0 200 200" role="img" aria-label="Pie chart of the answers">
      <circle className={styles.crust} cx="100" cy="100" r={R + 6} />
      {rest > 0 &&
        (rest > Math.PI * 2 - 0.001 ? (
          <circle className={`${styles.slice} ${styles.empty}`} cx="100" cy="100" r={R} />
        ) : (
          <path className={`${styles.slice} ${styles.empty}`} d={slicePath(angle, Math.PI * 2)} />
        ))}
      {rest > 0.6 && (
        <text className={styles.rest} x={qx} y={qy} textAnchor="middle" dominantBaseline="central">
          ?
        </text>
      )}
      {slices.map(({ a, i, start, end, fill }) => (
        <path
          key={`${i}-${a.foundBy ?? ""}`}
          className={`${styles.slice} ${fill ? styles.found : revealed ? styles.missed : styles.empty}`}
          style={fill ? { fill } : undefined}
          d={slicePath(start, end)}
        />
      ))}
      {slices.map(({ a, i, sweep, lx, ly, fill, name }) => {
        if (sweep <= 0.28) return null;
        const ink = fill ? (isLight(fill) ? styles.pointsOnLight : styles.pointsOnColor) : "";
        return (
          <g key={i}>
            {name && (
              <text className={`${styles.sliceName} ${ink}`} x={lx} y={ly - 7} textAnchor="middle" dominantBaseline="central">
                {name}
              </text>
            )}
            <text className={`${styles.points} ${ink}`} x={lx} y={name ? ly + 6 : ly} textAnchor="middle" dominantBaseline="central">
              {a.points}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

const ARTICLE = /^(the|a|an) /i;

/**
 * A slice's name, or null if the slice is too thin to hold it: a person's surname, or the whole answer (without
 * "The"). Never a cut-down answer, which could point at the wrong one ("United" for the United States or Kingdom).
 * A slice holds about 3 letters for every 4 points.
 */
export function sliceName(label: string, points: number, people: boolean): string | null {
  const words = label.replace(ARTICLE, "").split(/\s+/).filter(Boolean);
  const short = people ? words[words.length - 1] : words.join(" ");
  return short && short.length <= Math.floor(points * 0.75) ? short : null;
}

/** The answers as a list, in the same order as the pie, then a blank row for each answer still hidden. */
export function AnswerList({ answers, remaining, players, revealed }: Props) {
  const byId = new Map(players.map((p) => [p.id, p]));
  return (
    <ol className={styles.list}>
      {answers.map((a) => {
        const finder = a.foundBy ? byId.get(a.foundBy) : undefined;
        const color = finder ? PLAYER_COLORS[finder.color % PLAYER_COLORS.length] : undefined;
        return (
          <li key={a.id} className={`${styles.row} ${a.foundBy ? styles.rowFound : revealed ? styles.rowMissed : ""}`}>
            <span className={styles.swatch} style={color ? { background: color } : undefined} aria-hidden="true" />
            <span className={styles.answer}>
              <span className={styles.label}>{a.label}</span>
              <span className={styles.value}>{a.valueText}</span>
            </span>
            <span className={styles.by}>{finder ? finder.name : revealed && !a.foundBy ? "Nobody" : ""}</span>
            <span className={styles.pts}>{a.points}</span>
          </li>
        );
      })}
      {Array.from({ length: remaining }, (_, i) => (
        <li key={`hidden-${i}`} className={styles.row}>
          <span className={styles.swatch} aria-hidden="true" />
          <span className={styles.answer}>
            <span className={styles.hidden}>?</span>
          </span>
        </li>
      ))}
    </ol>
  );
}

/**
 * Phones, while a category's being played: the answers found so far as small chips under the pie (name and points,
 * in the finder's color), then how many are still hidden, and the wrong guesses on a line of their own.
 */
export function AnswerChips({ answers, remaining, players, misses = [] }: Omit<Props, "revealed"> & { misses?: string[] }) {
  const byId = new Map(players.map((p) => [p.id, p]));
  return (
    <>
      <ul className={styles.chips}>
        {answers.map((a) => {
          const finder = a.foundBy ? byId.get(a.foundBy) : undefined;
          const color = finder ? PLAYER_COLORS[finder.color % PLAYER_COLORS.length] : undefined;
          return (
            <li key={a.id} className={styles.chip} title={finder ? `Found by ${finder.name}` : undefined}>
              <span className={styles.swatch} style={color ? { background: color, borderColor: color } : undefined} aria-hidden="true" />
              <span className={styles.chipLabel}>{a.label}</span>
              <span className={styles.chipPts}>{a.points}</span>
            </li>
          );
        })}
        {remaining > 0 && <li className={styles.toFind}>{remaining} more to find</li>}
      </ul>
      <MissChips misses={misses} />
    </>
  );
}

/** Wrong guesses so far this category, struck through, so nobody repeats them. */
export function MissChips({ misses }: { misses: string[] }) {
  if (!misses.length) return null;
  return (
    <ul className={`${styles.chips} ${styles.missRow}`} aria-label="Wrong guesses">
      <li className={styles.missLabel} aria-hidden="true">
        Missed
      </li>
      <MissChipItems misses={misses} />
    </ul>
  );
}

function MissChipItems({ misses }: { misses: string[] }) {
  return (
    <>
      {misses.map((m) => (
        <li key={`miss-${m}`} className={`${styles.chip} ${styles.chipMiss}`} aria-label={`Wrong: ${m}`}>
          <span className={styles.chipLabel}>{m}</span>
        </li>
      ))}
    </>
  );
}

/** Whether a slice's color is light enough (the yellow) that its points read better in dark text than white. */
function isLight(hex: string): boolean {
  const m = hex.match(/^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i);
  if (!m) return false;
  const [r, g, b] = m.slice(1).map((h) => {
    const c = parseInt(h, 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.45;
}
