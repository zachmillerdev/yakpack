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
  /** How many theme words you've found: shown on the theme badge, which hops when it goes up. */
  themeCount: number;
  onWord: (word: string) => Verdict;
}

/** One round in play: the theme and clock, messages, the word being traced, and the grid. Scores wait for the end. */
export default function Play({ grid, deadline, toast, themeCount, onWord }: Props) {
  const now = useNow(true);
  usePageLocked();
  const [current, setCurrent] = useState("");
  // The word just sent, kept on screen for a moment: in red, shaking, if it isn't a word.
  const [sent, setSent] = useState<{ word: string; verdict: Verdict; at: number } | null>(null);
  useEffect(() => {
    if (!sent) return;
    const id = setTimeout(() => setSent(null), 600);
    return () => clearTimeout(id);
  }, [sent]);
  // A theme word (or the best word): a few of the theme's emoji (or stars) float up from the grid.
  const [burst, setBurst] = useState<{ emoji: string; at: number } | null>(null);
  useEffect(() => {
    if (!burst) return;
    const id = setTimeout(() => setBurst(null), 1100);
    return () => clearTimeout(id);
  }, [burst]);
  const send = useCallback(
    (word: string): Verdict => {
      const verdict = onWord(word);
      setSent({ word, verdict, at: Date.now() });
      if (verdict === "bad") play("notWord");
      else if (verdict === "old") play("alreadyFound");
      else if (word === grid.hidden) play("hiddenWord");
      else play(grid.themeWords.includes(word) ? "themeWord" : "word", { step: word.length });
      // A theme word or the best word: the tiles flash gold instead of green, and the burst.
      if (verdict === "good" && (word === grid.hidden || grid.themeWords.includes(word))) {
        setBurst({ emoji: word === grid.hidden ? "⭐" : (getTheme(grid.theme)?.emoji ?? "✨"), at: Date.now() });
        return "theme";
      }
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
        <div key={themeCount} className={`${styles.themeBadge} ${styles.playTheme} ${themeCount ? styles.hop : ""}`}>
          <span aria-hidden="true">{theme?.emoji}</span> {theme?.title ?? grid.theme}
          {themeCount > 0 && (
            <span className={styles.themeCount} aria-label={`${themeCount} theme ${themeCount === 1 ? "word" : "words"}`}>
              {themeCount}
            </span>
          )}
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
            <span key={toast.at} className={`${styles.message} ${toast.tone === "theme" ? styles.messageTheme : ""}`}>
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
        <div className={styles.gridStage}>
          <Grid letters={grid.letters} size={grid.size} onWord={send} onCurrent={setCurrent} />
          {burst && (
            <div key={burst.at} className={styles.burst} aria-hidden="true">
              {[0, 1, 2, 3, 4].map((i) => (
                <span key={i} className={styles[`burst${i}`]}>
                  {burst.emoji}
                </span>
              ))}
            </div>
          )}
        </div>
        <p className={styles.typeHint}>Drag across letters, or type and press Enter.</p>
      </div>
    </div>
  );
}

/**
 * While a round is on, the page doesn't scroll (or bounce), so a drag that misses the grid doesn't move everything.
 * The round's screen is made to fit the window (see .playScreen).
 */
function usePageLocked() {
  useEffect(() => {
    const html = document.documentElement;
    const body = document.body;
    const before = [html.style.overflow, body.style.overflow, html.style.overscrollBehavior];
    window.scrollTo(0, 0);
    html.style.overflow = "hidden";
    body.style.overflow = "hidden";
    html.style.overscrollBehavior = "none";
    return () => {
      [html.style.overflow, body.style.overflow, html.style.overscrollBehavior] = before;
    };
  }, []);
}
