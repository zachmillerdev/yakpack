import { useEffect } from "react";
import { DAILY_CATEGORIES, DAILY_LIVES, DAILY_TIMER } from "../dailySettings";
import ui from "../../ballpark/components/ui.module.css";
import styles from "../../../lib/daily/DailyPages.module.css";
import { focusOnLoad } from "../../../lib/focusOnLoad";

/** How to play (the ? button in the header): a sheet that slides up on phones, a dialog with ✕ on wider screens. */
export default function HelpSheet({ onClose }: { onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className={styles.sheetBack} onClick={onClose}>
      <div className={styles.sheet} role="dialog" aria-modal="true" aria-labelledby="help-title" onClick={(e) => e.stopPropagation()}>
        <div className={styles.grab} aria-hidden="true" />
        <div className={styles.sheetHead}>
          <h2 id="help-title" className={styles.sheetTitle}>
            How to play
          </h2>
          <button className={styles.close} type="button" aria-label="Close" onClick={onClose}>
            ✕
          </button>
        </div>
        <ol>
          <li>
            Each category has up to <strong>8 answers</strong>, worth 100 points in all. Bigger answers score more.
          </li>
          <li>
            Name them one at a time. A wrong answer or running out of time <strong>costs a heart</strong>.
          </li>
          <li>It ends when every answer is found or the hearts run out.</li>
          <li>
            <strong>Race</strong>: everyone guesses at once, and the first to name an answer gets it.
          </li>
          <li>
            <strong>Daily pie</strong>: the same {DAILY_CATEGORIES} categories for everyone, {DAILY_TIMER}s a guess, {DAILY_LIVES} hearts
            each.
          </li>
        </ol>
        <button className={`${ui.btn} ${ui.primary}`} type="button" onClick={onClose} autoFocus={focusOnLoad()} style={{ width: "100%" }}>
          Got it
        </button>
      </div>
    </div>
  );
}
