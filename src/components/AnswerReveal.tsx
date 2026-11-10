import type { Puzzle } from "../puzzles";
import RichText from "./RichText";
import styles from "./AnswerReveal.module.css";

/** The explanation, step-by-step walkthrough and "what it tests" line, shown once the answer is out. */
export default function AnswerReveal({ puzzle }: { puzzle: Puzzle }) {
  return (
    <section className={styles.explain}>
      <h3 className={styles.heading}>Explanation</h3>
      <RichText html={puzzle.explanation} />
      {puzzle.walkthrough && (
        <>
          <h3 className={`${styles.heading} ${styles.sub}`}>Step by step</h3>
          <RichText html={puzzle.walkthrough} />
        </>
      )}
      <p className={styles.tests}>What it tests: {puzzle.tests}</p>
    </section>
  );
}
