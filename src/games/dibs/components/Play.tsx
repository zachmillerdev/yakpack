import { useCallback, useEffect, useState, type ReactNode } from "react";
import type { PublicGrid } from "../protocol";
import { getTheme } from "../themes";
import { useNow } from "../lib/useRoom";
import Grid, { type Verdict } from "./Grid";
import Words, { clock, type ChipWord } from "./Words";
import SoundToggle from "../../ballpark/components/SoundToggle";
import { play } from "../../../lib/sound";
import styles from "../Dibs.module.css";

interface Props {
  grid: PublicGrid;
  /** Above the theme: "Daily #12", "Room KQTR". */
  kicker: string;
  deadline: number;
  /** With friends: everyone's points. */
  scores?: ReactNode;
  /** With friends: who just called dibs on what. */
  feed?: ReactNode;
  /** The words found so far, newest first. */
  words: ChipWord[];
  toast: string | null;
  onWord: (word: string) => Verdict;
  /** The Daily: stop early. */
  onDone?: () => void;
}

/** One round in play: the theme and clock, the grid, the word being traced, and the words found so far. */
export default function Play({ grid, kicker, deadline, scores, feed, words, toast, onWord, onDone }: Props) {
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
        <div>
          <span className={styles.kicker}>{kicker} · Theme</span>
          <div className={styles.themeName}>
            <span aria-hidden="true">{theme?.emoji}</span> {theme?.title ?? grid.theme}
          </div>
        </div>
        <div className={styles.timerBox}>
          <SoundToggle className={styles.sound} />
          {onDone && (
            <button className={styles.linkBtn} type="button" onClick={onDone}>
              Done
            </button>
          )}
          <span className={`${styles.timer} ${left < 15_000 ? styles.low : ""}`} role="timer" aria-label="Time left">
            {clock(left)}
          </span>
        </div>
      </div>
      {scores}
      <Grid letters={grid.letters} size={grid.size} onWord={send} onCurrent={setCurrent} />
      <div key={missed ? sent?.at : "current"} className={`${styles.current} ${missed ? styles.notWord : ""}`} aria-live="polite">
        {shown}
      </div>
      <p className={styles.typeHint}>Drag across letters, or type and press Enter.</p>
      {feed}
      <Words words={words} label="Your words" />
      {toast && (
        <div className={styles.toast} role="status">
          {toast}
        </div>
      )}
    </div>
  );
}
