import { HIDDEN_POINTS } from "../settings";
import { PLAYER_COLORS } from "../protocol";
import Words, { type ChipWord } from "./Words";
import ui from "../../ballpark/components/ui.module.css";
import styles from "../Dibs.module.css";

interface Props {
  /** The words found, in any order (with friends, each with its finder's colour). */
  found: ChipWord[];
  /** The grid's best word, and whether anyone found it. */
  hidden: string;
  hiddenFound: boolean;
  /** The best words nobody found. */
  missed: ChipWord[];
  missedLabel: string;
  /** With friends: each finder's name and colour, so the dots make sense. */
  legend?: [name: string, color: number][];
}

/**
 * "All words": the words found, highest points first, and the best ones missed. The best word sits in its list with a
 * star: first among the words found (it's worth the most), or first among the ones missed.
 */
export default function WordLists({ found, hidden, hiddenFound, missed, missedLabel, legend = [] }: Props) {
  const sorted = [...found].sort((a, b) => b.points - a.points || b.word.length - a.word.length || a.word.localeCompare(b.word));
  const misses = hiddenFound ? missed : [{ word: hidden, points: HIDDEN_POINTS, hidden: true }, ...missed];
  return (
    <>
      <section className={ui.panel}>
        <span className={styles.kicker}>
          {found.length} {found.length === 1 ? "word" : "words"} found
        </span>
        {legend.length > 1 && (
          <ul className={styles.legend} aria-label="Players">
            {legend.map(([name, color]) => (
              <li key={name}>
                <span className={styles.chipDot} style={{ background: PLAYER_COLORS[color % PLAYER_COLORS.length] }} aria-hidden="true" />
                {name}
              </li>
            ))}
          </ul>
        )}
        <div style={{ marginTop: 8 }}>
          <Words words={sorted} />
        </div>
      </section>
      {misses.length > 0 && (
        <section className={ui.panel}>
          <span className={styles.kicker}>{missedLabel}</span>
          <div style={{ marginTop: 8 }}>
            <Words words={misses} />
          </div>
        </section>
      )}
    </>
  );
}
