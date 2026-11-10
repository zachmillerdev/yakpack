import { useState } from "react";
import type { Puzzle } from "../puzzles";
import type { Progress, Status } from "../lib/progress";
import styles from "./AnswerSheet.module.css";

interface Props {
  puzzles: Puzzle[];
  progress: Progress;
  current: number | null;
  matches: (p: Puzzle) => boolean;
  onOpen: (index: number) => void;
  onReset: () => void;
}

const SPOKEN: Record<Status, string> = {
  right: "correct",
  partial: "partly correct",
  wrong: "incorrect",
  shown: "answer revealed",
};

/** The grid of numbered squares at the bottom, with the tally and the reset link. */
export default function AnswerSheet({ puzzles, progress, current, matches, onOpen, onReset }: Props) {
  const [confirming, setConfirming] = useState(false);
  const results = Object.values(progress);
  const count = (s: Status) => results.filter((r) => r.status === s).length;

  return (
    <section>
      <h4 className={styles.heading}>
        <span>
          Answer sheet · {count("right")} correct · {count("partial")} partly correct · {count("wrong")} incorrect ·{" "}
          {count("shown")} revealed · {puzzles.length - results.length} open
        </span>
        {confirming ? (
          <span className={styles.confirm}>
            Erase all answers?{" "}
            <button
              className={styles.link}
              type="button"
              onClick={() => {
                setConfirming(false);
                onReset();
              }}
            >
              Yes, reset
            </button>
            <button className={styles.link} type="button" onClick={() => setConfirming(false)}>
              Cancel
            </button>
          </span>
        ) : (
          <button className={styles.link} type="button" onClick={() => setConfirming(true)}>
            Reset progress
          </button>
        )}
      </h4>
      <div className={styles.grid}>
        {puzzles.map((p, i) => {
          const s = progress[p.id]?.status;
          const cls = [styles.cell, s && styles[s], i === current && styles.current, !matches(p) && styles.off]
            .filter(Boolean)
            .join(" ");
          return (
            <button
              key={p.id}
              className={cls}
              type="button"
              title={p.title}
              aria-label={`Question ${i + 1}: ${p.title}${s ? `, ${SPOKEN[s]}` : ""}`}
              onClick={() => onOpen(i)}
            >
              {i + 1}
            </button>
          );
        })}
      </div>
    </section>
  );
}
