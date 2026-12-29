import type { Unit } from "../questions";
import { formatValue } from "../scoring";
import { atBat } from "../atBat";
import type { PickKind } from "../pickers";
import { describeGuess, HitTag, type RevealRow } from "./RevealPanel";
import Medal, { medalPlaces } from "../../../lib/ui/Medal";
import { ReadyMark } from "../../../lib/rooms/Ready";
import type { ReadyCheck } from "../../../lib/rooms/protocol";
import ui from "../../../lib/ui/ui.module.css";
import styles from "./RevealPanel.module.css";

interface Props {
  rows: RevealRow[];
  unit: Unit;
  countLabel?: string;
  pickKind?: PickKind;
  /** Which question this is (0-based) and how many there are, for the "Question 3 of 10" label. */
  round: number;
  totalRounds: number;
  /** At the end: medals for the top 3 (ties share one), and who's ready for another game. */
  final?: boolean;
  ready?: ReadyCheck | null;
}

/** After a question and at the end: everyone ranked by their total, with what they guessed and what it gave them. */
export default function RoundStandings({ rows, unit, countLabel, pickKind, round, totalRounds, final = false, ready = null }: Props) {
  const sorted = [...rows].sort((a, b) => b.total - a.total || b.points - a.points || a.name.localeCompare(b.name));
  const outOf = (round + 1) * 100;
  const places = final ? medalPlaces(sorted.map((r) => r.total)) : [];
  return (
    <section className={`${ui.panel} ${styles.tight}`}>
      {!final && (
        <p className={styles.meta}>
          After question <span className={ui.digits}>{round + 1}</span> of {totalRounds}
        </p>
      )}
      <h2 className={styles.boardTitle}>{final ? "Final standings" : "Standings"}</h2>
      <table className={styles.results}>
        <thead>
          <tr>
            <th className={styles.rank}>#</th>
            <th>Player</th>
            <th>{final ? "Last guess" : "Guess"}</th>
            <th className={styles.hitCol}>
              <span className={ui.srOnly}>Hit</span>
            </th>
            <th className={`${styles.num} ${final ? styles.wideOnly : ""}`}>Round</th>
            {final && (
              <th className={styles.readyCol}>
                <span className={ui.srOnly}>Ready</span>
              </th>
            )}
            <th className={styles.num}>Total</th>
          </tr>
        </thead>
        <tbody>
          {sorted.map((r, i) => (
            <tr key={r.id} className={r.isYou ? styles.you : undefined}>
              <td className={`${styles.rank} ${ui.digits}`}>
                {places[i] ? <Medal place={places[i]!} size={22} /> : 1 + sorted.filter((o) => o.total > r.total).length}
              </td>
              <td>
                {/* On phones a long name is cut short with "…" (the full name on hover). */}
                <span className={styles.name} title={r.name}>
                  {r.name}
                </span>
              </td>
              <td>
                {r.guess == null ? (
                  <span className={ui.muted}>
                    <span className={styles.unitWide}>No answer</span>
                    <span className={styles.narrowOnly} aria-label="No answer">
                      —
                    </span>
                  </span>
                ) : (
                  <GuessCell r={r} unit={unit} countLabel={countLabel} pickKind={pickKind} />
                )}
              </td>
              <td className={styles.hitCol}>
                <HitTag result={atBat(r.guess, r.points)} />
              </td>
              <td className={`${styles.num} ${styles.gain} ${final ? styles.wideOnly : ""}`}>+{r.points}</td>
              {final && (
                <td className={styles.readyCol}>
                  <ReadyMark check={ready} id={r.id} />
                </td>
              )}
              <td className={`${styles.num} ${ui.digits}`}>
                {r.total}
                <span className={styles.outOf}>/{outOf}</span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

/**
 * A guess in the results table. A unit written after the number ("1,852 meters", "3.4 million people") is left off on
 * phones, where it would wrap. And "1.23 million" is "1.23M" there.
 */
function GuessCell({ r, unit, countLabel, pickKind }: { r: RevealRow; unit: Unit; countLabel?: string; pickKind?: PickKind }) {
  const full = describeGuess(r, unit, countLabel, pickKind);
  const bare = r.guess == null || r.pick ? null : formatValue(r.guess, "count");
  if (!bare || !full.startsWith(`${bare} `) || unit === "times") return <Short text={full} />;
  return (
    <>
      <Short text={bare} />
      <span className={styles.unitWide}>{full.slice(bare.length)}</span>
    </>
  );
}

function Short({ text }: { text: string }) {
  const [, before, size, after] = /^(.*\d) (million|billion|trillion)\b(.*)$/.exec(text) ?? [];
  if (!size) return <>{text}</>;
  return (
    <>
      <span className={styles.unitWide}>{text}</span>
      <span className={`${styles.narrowOnly} ${styles.short}`}>
        {before}
        {size[0]!.toUpperCase()}
        {after}
      </span>
    </>
  );
}
