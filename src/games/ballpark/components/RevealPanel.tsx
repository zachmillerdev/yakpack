import type { ReactNode } from "react";
import type { Unit } from "../questions";
import { formatValue, signedDistance } from "../scoring";
import Celebration from "./Celebration";
import { PICKERS, type PickKind } from "../pickers";
import ui from "./ui.module.css";
import styles from "./RevealPanel.module.css";

export interface RevealRow {
  id: string;
  name: string;
  guess: number | null;
  /** What they picked, for pick questions. */
  pick?: string;
  points: number;
  /** Their game total including this question. When given, the table doubles as the scoreboard. */
  total?: number;
  isYou?: boolean;
}

interface Props {
  prompt: string;
  unit: Unit;
  countLabel?: string;
  answer: number;
  answerText: string;
  explanation: string;
  source: { label: string; url: string };
  rows: RevealRow[];
  /** Buttons or a waiting message. */
  actions: ReactNode;
  /** Show the "Home run!" celebration (you scored 100). */
  celebrate?: boolean;
  /** For pick questions: what kind of thing was picked. */
  pickKind?: PickKind;
  /** Which question this is (0-based) and how many there are, for the "Question 3 of 10" label. */
  round?: number;
  totalRounds?: number;
  /** Most points possible so far, shown after each total as "/500". */
  outOf?: number;
}

/** The answer, how close everyone was, and why. */
export default function RevealPanel(props: Props) {
  const {
    prompt,
    unit,
    countLabel,
    answer,
    answerText,
    explanation,
    source,
    rows,
    actions,
    celebrate,
    pickKind,
    round,
    totalRounds,
    outOf,
  } = props;
  const withTotals = rows.length > 0 && rows.every((r) => r.total != null);
  // With totals: ranked by game total (the scoreboard). Without: by this question's points.
  const sorted = [...rows].sort((a, b) => (withTotals ? b.total! - a.total! : 0) || b.points - a.points || a.name.localeCompare(b.name));
  const rank = (r: RevealRow) => 1 + sorted.filter((o) => o.total! > r.total!).length;

  return (
    <section className={ui.panel}>
      {celebrate && <Celebration />}
      {round != null && totalRounds != null && (
        <p className={styles.meta}>
          Question <span className={ui.digits}>{round + 1}</span> of {totalRounds}
        </p>
      )}
      <p className={styles.prompt}>{prompt}</p>
      <div className={styles.answer}>
        <span className={ui.label}>Answer</span>
        <p className={styles.answerText}>{answerText}</p>
      </div>

      <Meter unit={unit} answer={answer} rows={rows} />

      <table className={`${styles.results} ${withTotals ? styles.board : ""}`}>
        <thead>
          <tr>
            {withTotals && <th className={styles.rank}>#</th>}
            <th>Player</th>
            <th>Guess</th>
            <th className={styles.num}>{withTotals ? "Round" : "Points"}</th>
            {withTotals && <th className={styles.num}>Total</th>}
          </tr>
        </thead>
        <tbody>
          {sorted.map((r) => (
            <tr key={r.id} className={r.isYou ? styles.you : undefined}>
              {withTotals && <td className={`${styles.rank} ${ui.digits}`}>{rank(r)}</td>}
              <td>
                {r.name}
                {r.isYou && r.name !== "You" && <span className={styles.youTag}> (you)</span>}
              </td>
              <td>{r.guess == null ? <span className={ui.muted}>No answer</span> : describeGuess(r, unit, countLabel, pickKind)}</td>
              {withTotals ? (
                <>
                  <td className={`${styles.num} ${styles.gain}`}>+{r.points}</td>
                  <td className={`${styles.num} ${ui.digits}`}>
                    {r.total}
                    {outOf ? <span className={styles.outOf}>/{outOf}</span> : null}
                  </td>
                </>
              ) : (
                <td className={`${styles.num} ${ui.digits}`}>{r.points}</td>
              )}
            </tr>
          ))}
        </tbody>
      </table>

      <div className={styles.why}>
        <p>{explanation}</p>
        <p className={styles.source}>
          Source:{" "}
          <a href={source.url} target="_blank" rel="noreferrer">
            {source.label}
          </a>
        </p>
      </div>

      <div className={ui.row}>{actions}</div>
    </section>
  );
}

/** "Sweden (10.6 million)" or "Abraham Lincoln (16th)" for a pick, otherwise just the number. */
export function describeGuess(r: { guess: number | null; pick?: string }, unit: Unit, countLabel?: string, pickKind?: PickKind): string {
  if (r.guess == null) return "No answer";
  if (r.pick && pickKind) return PICKERS[pickKind].describe(r.pick);
  return formatValue(r.guess, unit, countLabel);
}

const RANGE = 2.2; // how far off (in score distance) the edges of the meter are: roughly a factor of 9

/**
 * A strip with the answer in the middle and each guess placed by how far off it was, on the same
 * scale the score uses. The bands show 90+ points, 50+ points, and the rest.
 */
function Meter({ unit, answer, rows }: { unit: Unit; answer: number; rows: RevealRow[] }) {
  // Keep markers fully on the strip even when a guess is way off.
  const pos = (d: number) => Math.min(96, Math.max(4, 50 + (Math.max(-RANGE, Math.min(RANGE, d)) / RANGE) * 50));
  const inner = (Math.sqrt(Math.LN2 * Math.log(100 / 90)) / RANGE) * 50; // half-width of the 90+ band
  const outer = (Math.LN2 / RANGE) * 50; // half-width of the 50+ band (a factor of 2)
  const placed = rows
    .map((r) => ({ ...r, d: r.guess == null ? null : signedDistance(r.guess, answer, unit) }))
    .filter((r): r is RevealRow & { d: number } => r.d != null);

  return (
    <div className={styles.meter} aria-hidden="true">
      <div className={styles.track}>
        <div className={styles.band50} style={{ left: `${50 - outer}%`, width: `${outer * 2}%` }} />
        <div className={styles.band90} style={{ left: `${50 - inner}%`, width: `${inner * 2}%` }} />
        <div className={styles.center} />
        {placed.map((r, i) => (
          <div
            key={r.id}
            className={`${styles.marker} ${r.isYou ? styles.markerYou : ""}`}
            style={{ left: `${pos(r.d)}%`, top: `${8 + (i % 3) * 14}px` }}
            title={r.name}
          >
            {r.name.slice(0, 2)}
          </div>
        ))}
      </div>
      <div className={styles.scale}>
        <span>Too low</span>
        <span>Spot on</span>
        <span>Too high</span>
      </div>
    </div>
  );
}
