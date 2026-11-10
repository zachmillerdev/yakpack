import type { Puzzle } from "../puzzles";
import type { Progress } from "../lib/progress";
import type { CategoryFilter, DifficultyFilter } from "../ThinkTwice";
import Sheet from "./Sheet";
import styles from "./DoneCard.module.css";

interface Props {
  category: CategoryFilter;
  difficulty: DifficultyFilter;
  /** The puzzles in the current filter. */
  puzzles: Puzzle[];
  progress: Progress;
  onRetryMissed: () => void;
}

/** Shown instead of a puzzle when every puzzle in the current filter has been answered (or none match). */
export default function DoneCard({ category, difficulty, puzzles, progress, onRetryMissed }: Props) {
  const total = puzzles.length;
  const correct = puzzles.filter((p) => progress[p.id]?.status === "right").length;
  const setName =
    [difficulty !== "Any" ? difficulty : "", category !== "All" ? category : ""].filter(Boolean).join(" · ") || "Full deck";

  return (
    <Sheet>
      <div className={styles.meta}>
        <span className={styles.name}>{setName}</span>
        <span>{total ? "complete" : "empty"}</span>
      </div>
      {total ? (
        <>
          <p className={styles.big}>
            {correct} / {total}
          </p>
          <p className={styles.text}>
            You've answered every puzzle in this set. Pick any square on the answer sheet below to retry it, or try
            another category or difficulty.
          </p>
          <button className={styles.btn} type="button" disabled={correct === total} onClick={onRetryMissed}>
            Retry the ones I didn't get
          </button>
        </>
      ) : (
        <p className={styles.text}>No puzzles match this category and difficulty. Pick a different combination above.</p>
      )}
    </Sheet>
  );
}
