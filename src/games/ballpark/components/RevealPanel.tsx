import { useCallback, useEffect, useState, type ReactNode } from "react";
import type { Unit } from "../questions";
import { formatValue } from "../scoring";
import { AT_BATS, atBat, howFarOff } from "../atBat";
import { play } from "../../../lib/sound";
import AtBatField from "./AtBatField";
import Celebration from "./Celebration";
import { PICKERS, type PickKind } from "../pickers";
import ui from "../../../lib/ui/ui.module.css";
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

/**
 * Your at-bat (how close you were, as a hit), the answer, everyone's guesses, and why. While the ball flies, your guess
 * shows by the plate and the answer and scores wait: they show as it lands, with the call over the field.
 */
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
  const you = rows.find((r) => r.isYou);
  // Playing alone: one line for your result rather than a table.
  const solo = rows.length === 1 && !!you;
  const result = you ? atBat(you.guess, you.points) : null;
  const [landed, setLanded] = useState(!result);
  const land = useCallback(() => setLanded(true), []);

  // How close you were, as a hit lands (the bat's crack played as it took off: see AtBatField). A home run's fanfare
  // comes with its celebration; a strikeout's sound is the pitch into the mitt.
  // (A strikeout is no guess, or one worth 0 points.)
  const yourGuess = you?.guess ?? null;
  const yourPoints = you?.points ?? 0;
  useEffect(() => {
    if (!landed || !you || yourGuess == null || yourPoints <= 0 || yourPoints >= 100) return;
    play(yourPoints >= 80 ? "close" : yourPoints >= 40 ? "okay" : "wayOff");
  }, [landed, you, yourGuess, yourPoints]);

  return (
    <section className={ui.panel}>
      {celebrate && landed && <Celebration />}
      {round != null && totalRounds != null && (
        <p className={styles.meta}>
          Question <span className={ui.digits}>{round + 1}</span> of {totalRounds}
        </p>
      )}
      <p className={styles.prompt}>{prompt}</p>

      {result && (
        <div className={styles.atBat}>
          <AtBatField result={result} onLanded={land} />
          {/* Your guess by the plate while the ball flies. */}
          {!landed && you?.guess != null && <span className={styles.yourGuess}>You: {describeGuess(you, unit, countLabel, pickKind)}</span>}
          {/* The call, in the sky over the field. A home run's call is the celebration's banner. */}
          <div className={`${styles.call} ${landed ? styles.shown : ""}`} data-result={result} aria-live="polite">
            {landed && result !== "HR" && <p className={styles.callText}>{AT_BATS[result].call}</p>}
            {landed && you?.guess != null && <p className={styles.howFar}>{howFarOff(you.guess, answer, unit)}</p>}
          </div>
        </div>
      )}

      <div className={`${styles.answer} ${landed ? "" : styles.answerWaiting}`}>
        <span className={ui.label}>Answer</span>
        <p className={styles.answerText}>{landed ? answerText : "? ? ?"}</p>
      </div>

      {solo && you ? (
        <p className={`${styles.oneLine} ${landed ? "" : styles.pending}`} aria-busy={!landed}>
          <span className={styles.oneLineGuess}>
            You guessed <strong>{you.guess == null ? "nothing" : describeGuess(you, unit, countLabel, pickKind)}</strong>
          </span>
          <HitTag result={atBat(you.guess, you.points)} />
          <span className={`${styles.gainText} ${you.points ? "" : styles.noGain}`}>+{you.points}</span>
          <span className={`${styles.oneLineTotal} ${ui.digits}`}>
            {you.total ?? you.points}
            {outOf ? <span className={styles.outOf}>/{outOf}</span> : null}
          </span>
        </p>
      ) : (
        <table className={`${styles.results} ${withTotals ? styles.board : ""} ${landed ? "" : styles.pending}`} aria-busy={!landed}>
          <thead>
            <tr>
              {withTotals && <th className={styles.rank}>#</th>}
              <th>Player</th>
              <th>Guess</th>
              <th className={styles.hitCol}>
                <span className={ui.srOnly}>Hit</span>
              </th>
              <th className={styles.num}>{withTotals ? "Round" : "Points"}</th>
              {withTotals && <th className={styles.num}>Total</th>}
            </tr>
          </thead>
          <tbody>
            {sorted.map((r) => (
              <tr key={r.id} className={r.isYou ? styles.you : undefined}>
                {withTotals && <td className={`${styles.rank} ${ui.digits}`}>{rank(r)}</td>}
                <td>
                  {/* On phones a long name is cut short with "…" (the full name on hover), and your row's highlight says it's you. */}
                  <span className={styles.name} title={r.name}>
                    {r.name}
                  </span>
                  {r.isYou && r.name !== "You" && <span className={styles.youTag}> (you)</span>}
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
      )}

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

/**
 * A guess in the results table. A unit written after the number ("1,852 meters", "3.4 million people") is left off on
 * phones, where it would wrap: the answer above already says it. And "1.23 million" is "1.23M" there.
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

/** A player's at-bat as a small tag: K, 1B, 2B, 3B or HR. */
function HitTag({ result }: { result: ReturnType<typeof atBat> }) {
  return (
    <span className={styles.hit} data-result={result}>
      {AT_BATS[result].tag}
    </span>
  );
}
