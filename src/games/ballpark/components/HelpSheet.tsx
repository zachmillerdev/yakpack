import { useEffect } from "react";
import { DAILY_QUESTIONS, DAILY_TIMER } from "../dailySettings";
import ui from "../../../lib/ui/ui.module.css";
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
            Every answer is a number. The closer your guess, the more points, up to <strong>100</strong>. Half or double the answer scores
            about 50.
          </li>
          <li>
            Each guess is an at-bat: spot on is a <strong>home run</strong>, 90+ a triple, 50+ a double, any points a single, none a{" "}
            <strong>strikeout</strong>.
          </li>
          <li>
            The <strong>Daily lineup</strong>: the same {DAILY_QUESTIONS} questions for everyone, {DAILY_TIMER}s each, once a day.
          </li>
        </ol>
        <button className={`${ui.btn} ${ui.primary}`} type="button" onClick={onClose} autoFocus={focusOnLoad()} style={{ width: "100%" }}>
          Got it
        </button>
      </div>
    </div>
  );
}
