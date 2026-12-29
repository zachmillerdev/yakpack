import { useCallback, useEffect, useState } from "react";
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
  /** Their game total including this question. */
  total: number;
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
  /** How you did. */
  you: RevealRow;
  /** The answer's fact and source. Not with a TV: it has them. */
  why: boolean;
  /** Show the "Home run!" celebration (you scored 100). */
  celebrate?: boolean;
  /** For pick questions: what kind of thing was picked. */
  pickKind?: PickKind;
  /** Which question this is (0-based) and how many there are, for the "Question 3 of 10" label. */
  round: number;
  totalRounds: number;
}

/**
 * Your at-bat (how close you were, as a hit), the answer, what you scored, and why. (What everyone else guessed comes
 * after, on RoundStandings.) While the ball flies, your guess shows by the plate and the answer and your points wait:
 * they show as it lands, with the call over the field.
 */
export default function RevealPanel(props: Props) {
  const { prompt, unit, countLabel, answer, answerText, explanation, source, you, why, celebrate, pickKind, round, totalRounds } = props;
  const result = atBat(you.guess, you.points);
  const [landed, setLanded] = useState(false);
  const land = useCallback(() => setLanded(true), []);

  // How close you were, as a hit lands (the bat's crack played as it took off: see AtBatField). A home run's fanfare
  // comes with its celebration; a strikeout's sound is the pitch into the mitt.
  // (A strikeout is no guess, or one worth 0 points.)
  const yourGuess = you.guess;
  const yourPoints = you.points;
  useEffect(() => {
    if (!landed || yourGuess == null || yourPoints <= 0 || yourPoints >= 100) return;
    play(yourPoints >= 80 ? "close" : yourPoints >= 40 ? "okay" : "wayOff");
  }, [landed, yourGuess, yourPoints]);

  return (
    <section className={`${ui.panel} ${styles.tight}`}>
      {celebrate && landed && <Celebration />}
      <p className={styles.meta}>
        Question <span className={ui.digits}>{round + 1}</span> of {totalRounds}
      </p>
      <p className={styles.prompt}>{prompt}</p>

      <div className={styles.atBat}>
        <AtBatField result={result} onLanded={land} />
        {/* Your guess by the plate while the ball flies. */}
        {!landed && you.guess != null && <span className={styles.yourGuess}>You: {describeGuess(you, unit, countLabel, pickKind)}</span>}
        {/* The call, in the sky over the field. A home run's call is the celebration's banner. */}
        <div className={`${styles.call} ${landed ? styles.shown : ""}`} data-result={result} aria-live="polite">
          {landed && result !== "HR" && <p className={styles.callText}>{AT_BATS[result].call}</p>}
          {landed && you.guess != null && <p className={styles.howFar}>{howFarOff(you.guess, answer, unit)}</p>}
        </div>
      </div>

      <div className={`${styles.answer} ${landed ? "" : styles.answerWaiting}`}>
        <span className={ui.label}>Answer</span>
        <p className={styles.answerText}>{landed ? answerText : "? ? ?"}</p>
      </div>

      <p className={`${styles.oneLine} ${landed ? "" : styles.pending}`} aria-busy={!landed}>
        <span className={styles.oneLineGuess}>
          You guessed <strong>{you.guess == null ? "nothing" : describeGuess(you, unit, countLabel, pickKind)}</strong>
        </span>
        <HitTag result={atBat(you.guess, you.points)} />
        <span className={`${styles.gainText} ${you.points ? "" : styles.noGain}`}>+{you.points}</span>
        <span className={`${styles.oneLineTotal} ${ui.digits}`}>
          {you.total}
          <span className={styles.outOf}>/{(round + 1) * 100}</span>
        </span>
      </p>

      {why && (
        <div className={styles.why}>
          <p>{explanation}</p>
          <p className={styles.source}>
            Source:{" "}
            <a href={source.url} target="_blank" rel="noreferrer">
              {source.label}
            </a>
          </p>
        </div>
      )}
    </section>
  );
}

/** "Sweden (10.6 million)" or "Abraham Lincoln (16th)" for a pick, otherwise just the number. */
export function describeGuess(r: { guess: number | null; pick?: string }, unit: Unit, countLabel?: string, pickKind?: PickKind): string {
  if (r.guess == null) return "No answer";
  if (r.pick && pickKind) return PICKERS[pickKind].describe(r.pick);
  return formatValue(r.guess, unit, countLabel);
}

/** A player's at-bat as a small tag: K, 1B, 2B, 3B or HR. */
export function HitTag({ result }: { result: ReturnType<typeof atBat> }) {
  return (
    <span className={styles.hit} data-result={result}>
      {AT_BATS[result].tag}
    </span>
  );
}
