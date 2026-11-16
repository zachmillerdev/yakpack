import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useDocumentTitle } from "../../lib/useDocumentTitle";
import { PUZZLES, type Category, type Difficulty, type Puzzle } from "./puzzles";
import { loadProgress, saveProgress, type Progress, type Status } from "./lib/progress";
import Header from "./components/Header";
import Filters from "./components/Filters";
import PuzzleSheet from "./components/PuzzleSheet";
import DoneCard from "./components/DoneCard";
import AnswerSheet from "./components/AnswerSheet";
import styles from "./ThinkTwice.module.css";

export type CategoryFilter = Category | "All";
export type DifficultyFilter = Difficulty | "Any";

export default function ThinkTwice() {
  useDocumentTitle("Think Twice · The Yak Pack", "/icons/think-twice.svg");
  const [progress, setProgress] = useState<Progress>(loadProgress);
  const [category, setCategory] = useState<CategoryFilter>("All");
  const [difficulty, setDifficulty] = useState<DifficultyFilter>("Any");
  // Index into PUZZLES of the open puzzle, or null when the current set is finished.
  const [current, setCurrent] = useState<number | null>(null);
  // Bumped every time a puzzle is opened, so the sheet starts fresh even when reopening the same one.
  const [attempt, setAttempt] = useState(0);
  // Once the server says grading isn't available, stop asking until the page is reloaded.
  const graderOff = useRef(false);

  useEffect(() => saveProgress(progress), [progress]);

  const matches = useCallback(
    (p: Puzzle, c: CategoryFilter = category, d: DifficultyFilter = difficulty) =>
      (c === "All" || p.category === c) && (d === "Any" || p.difficulty === d),
    [category, difficulty],
  );

  /** The next unanswered puzzle in question order after `from`, wrapping round, within the filters. */
  const nextOpen = useCallback(
    (from: number, opts: { skipFrom?: boolean; progress?: Progress; filter?: (p: Puzzle) => boolean } = {}) => {
      const done = opts.progress ?? progress;
      const ok = opts.filter ?? ((p: Puzzle) => matches(p));
      const n = PUZZLES.length;
      for (let k = 1; k <= (opts.skipFrom ? n - 1 : n); k++) {
        const i = (((from + k) % n) + n) % n;
        if (ok(PUZZLES[i]) && !done[PUZZLES[i].id]) return i;
      }
      return null;
    },
    [progress, matches],
  );

  const open = useCallback((i: number | null) => {
    setCurrent(i);
    setAttempt((a) => a + 1);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
  }, []);

  // Open the first puzzle on load.
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    setCurrent(nextOpen(-1));
  }, [nextOpen]);

  const record = useCallback(
    (status: Status, hints: number) => {
      if (current == null) return;
      setProgress((prev) => ({ ...prev, [PUZZLES[current].id]: { status, hints } }));
    },
    [current],
  );

  const goNext = useCallback(() => open(nextOpen(current ?? -1)), [open, nextOpen, current]);
  const skip = useCallback(() => {
    const n = nextOpen(current ?? -1, { skipFrom: true });
    if (n != null) open(n);
  }, [open, nextOpen, current]);

  const changeCategory = (c: CategoryFilter) => {
    setCategory(c);
    open(nextOpen(-1, { filter: (p) => matches(p, c, difficulty) }));
  };
  const changeDifficulty = (d: DifficultyFilter) => {
    setDifficulty(d);
    open(nextOpen(-1, { filter: (p) => matches(p, category, d) }));
  };

  const retryMissed = () => {
    const kept: Progress = {};
    for (const [id, r] of Object.entries(progress)) {
      const p = PUZZLES.find((x) => x.id === id);
      if (r.status === "right" || !p || !matches(p)) kept[id] = r;
    }
    setProgress(kept);
    open(nextOpen(-1, { progress: kept }));
  };

  const reset = () => {
    setProgress({});
    open(nextOpen(-1, { progress: {} }));
  };

  const solved = useMemo(() => Object.values(progress).filter((r) => r.status === "right").length, [progress]);
  const puzzle = current == null ? null : PUZZLES[current];

  return (
    <div className={styles.page}>
      <div className={styles.wrap}>
        <Header solved={solved} total={PUZZLES.length} />
        <Filters
          puzzles={PUZZLES}
          category={category}
          difficulty={difficulty}
          matches={matches}
          onCategory={changeCategory}
          onDifficulty={changeDifficulty}
        />
        {puzzle ? (
          <PuzzleSheet
            key={attempt}
            puzzle={puzzle}
            number={current! + 1}
            previous={progress[puzzle.id]}
            graderOff={graderOff}
            onRecord={record}
            onNext={goNext}
            onSkip={skip}
          />
        ) : (
          <DoneCard
            category={category}
            difficulty={difficulty}
            puzzles={PUZZLES.filter((p) => matches(p))}
            progress={progress}
            onRetryMissed={retryMissed}
          />
        )}
        <AnswerSheet puzzles={PUZZLES} progress={progress} current={current} matches={matches} onOpen={open} onReset={reset} />
      </div>
    </div>
  );
}
