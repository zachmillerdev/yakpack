import { useEffect, useRef, useState } from "react";
import { CATEGORIES, DIFFICULTIES, type Puzzle } from "../puzzles";
import type { CategoryFilter, DifficultyFilter } from "../ThinkTwice";
import styles from "./Filters.module.css";

interface Props {
  puzzles: Puzzle[];
  category: CategoryFilter;
  difficulty: DifficultyFilter;
  matches: (p: Puzzle, c?: CategoryFilter, d?: DifficultyFilter) => boolean;
  onCategory: (c: CategoryFilter) => void;
  onDifficulty: (d: DifficultyFilter) => void;
}

const LEVEL_CLASSES = { Easy: styles.easy, Medium: styles.medium, Hard: styles.hard };

/** Categories as tabs (with counts), difficulty as three toggles: pressing the one that's on goes back to Any. */
export default function Filters({ puzzles, category, difficulty, matches, onCategory, onDifficulty }: Props) {
  // Each tab's count assumes the difficulty stays as it is.
  const count = (c: CategoryFilter) => puzzles.filter((p) => matches(p, c, difficulty)).length;
  const categories: CategoryFilter[] = ["All", ...CATEGORIES];
  const tabs = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState(false);

  // Fades the right edge while there are tabs still to scroll to (on a phone).
  const checkMore = () => {
    const el = tabs.current;
    if (el) setMore(el.scrollLeft + el.clientWidth < el.scrollWidth - 2);
  };
  useEffect(() => {
    checkMore();
    window.addEventListener("resize", checkMore);
    return () => window.removeEventListener("resize", checkMore);
  }, []);

  return (
    <nav className={styles.filters} aria-label="Filter puzzles">
      <div ref={tabs} className={styles.tabs} data-more={more || undefined} onScroll={checkMore} role="group" aria-label="Category">
        {categories.map((c) => (
          <button key={c} className={styles.tab} type="button" aria-pressed={category === c} onClick={() => onCategory(c)}>
            {c} <span className={styles.count}>{count(c)}</span>
          </button>
        ))}
      </div>
      <div className={styles.levels} role="group" aria-label="Difficulty">
        {DIFFICULTIES.map((d) => (
          <button
            key={d}
            className={`${styles.level} ${LEVEL_CLASSES[d]}`}
            type="button"
            aria-pressed={difficulty === d}
            onClick={() => onDifficulty(difficulty === d ? "Any" : d)}
          >
            <span className={styles.dot} aria-hidden="true" />
            {d}
          </button>
        ))}
      </div>
    </nav>
  );
}
