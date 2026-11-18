import { Fragment, useCallback, useEffect, useState } from "react";
import type { PublicGrid } from "../protocol";
import { getTheme } from "../themes";
import { useNow } from "../lib/useRoom";
import Grid, { type Verdict } from "./Grid";
import { clock, type Toast } from "./Words";
import { play } from "../../../lib/sound";
import styles from "../Dibs.module.css";

interface Props {
  grid: PublicGrid;
  deadline: number;
  toast: Toast | null;
  onWord: (word: string) => Verdict;
}

/** One round in play: the theme and clock, messages, the word being traced, and the grid. Scores wait for the end. */
export default function Play({ grid, deadline, toast, onWord }: Props) {
  const now = useNow(true);
  const [current, setCurrent] = useState("");
  // The word just sent, kept on screen for a moment: in red, shaking, if it isn't a word.
  const [sent, setSent] = useState<{ word: string; verdict: Verdict; at: number } | null>(null);
  useEffect(() => {
    if (!sent) return;
    const id = setTimeout(() => setSent(null), 600);
    return () => clearTimeout(id);
  }, [sent]);
  const send = useCallback(
    (word: string): Verdict => {
      const verdict = onWord(word);
      setSent({ word, verdict, at: Date.now() });
      if (verdict === "bad") play("notWord");
      else if (verdict === "old") play("alreadyFound");
      else if (word === grid.hidden) play("hiddenWord");
      else play(grid.themeWords.includes(word) ? "themeWord" : "word", { step: word.length });
      return verdict;
    },
    [onWord, grid],
  );
  const shown = current || sent?.word || "";
  const missed = !current && sent?.verdict === "bad";
  const theme = getTheme(grid.theme);
  const left = deadline - now;
  return (
    <div className={styles.play}>
      <div className={styles.playHead}>
        <div className={`${styles.themeBadge} ${styles.playTheme}`}>
          <span aria-hidden="true">{theme?.emoji}</span> {theme?.title ?? grid.theme}
        </div>
        <div className={styles.timerBox}>
          <span className={`${styles.timer} ${left < 15_000 ? styles.low : ""}`} role="timer" aria-label="Time left">
            {clock(left)}
          </span>
        </div>
      </div>
      {/* The word being traced and the grid, in the middle of the screen. */}
      <div className={styles.playMiddle}>
        {/* Messages ("Too slow!", "Dibs!") in one place just above the grid, with room kept for them. */}
        <div className={styles.messageStrip} role="status">
          {toast && (
            <span key={toast.at} className={styles.message}>
              {toast.text.split("{word}").map((part, i) => (
                <Fragment key={i}>
                  {i > 0 && <b className={styles.messageWord}>{toast.word?.toUpperCase()}</b>}
                  {part}
                </Fragment>
              ))}
            </span>
          )}
        </div>
        <div key={missed ? sent?.at : "current"} className={`${styles.current} ${missed ? styles.notWord : ""}`} aria-live="polite">
          {shown}
        </div>
        <Grid letters={grid.letters} size={grid.size} onWord={send} onCurrent={setCurrent} />
        <p className={styles.typeHint}>Drag across letters, or type and press Enter.</p>
      </div>
    </div>
  );
}
