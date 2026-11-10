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

export default function Filters({ puzzles, category, difficulty, matches, onCategory, onDifficulty }: Props) {
  // Each chip's count assumes the other filter stays as it is.
  const count = (c: CategoryFilter, d: DifficultyFilter) => puzzles.filter((p) => matches(p, c, d)).length;
  const categories: CategoryFilter[] = ["All", ...CATEGORIES];
  const difficulties: DifficultyFilter[] = ["Any", ...DIFFICULTIES];

  return (
    <nav className={styles.filters} aria-label="Filter puzzles">
      <div className={styles.row} role="group" aria-label="Category">
        <span className={styles.label}>Category</span>
        {categories.map((c) => (
          <Chip key={c} label={c} count={count(c, difficulty)} pressed={category === c} onClick={() => onCategory(c)} />
        ))}
      </div>
      <div className={styles.row} role="group" aria-label="Difficulty">
        <span className={styles.label}>Difficulty</span>
        {difficulties.map((d) => (
          <Chip key={d} label={d} count={count(category, d)} pressed={difficulty === d} onClick={() => onDifficulty(d)} />
        ))}
      </div>
    </nav>
  );
}

function Chip({ label, count, pressed, onClick }: { label: string; count: number; pressed: boolean; onClick: () => void }) {
  return (
    <button className={styles.chip} type="button" aria-pressed={pressed} onClick={onClick}>
      {label} <span className={styles.count}>{count}</span>
    </button>
  );
}
