import { useEffect } from "react";
import { DAILY_QUESTIONS, DAILY_TIMER } from "../dailySettings";
import ui from "./ui.module.css";
import styles from "../../../lib/daily/DailyPages.module.css";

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
            Every question has a number for an answer. Guess as close as you can: the closer, the more points, up to <strong>100</strong>.
            Off by half or double scores about 50.
          </li>
          <li>
            Your guess is your at-bat. Spot on is a <strong>home run</strong>, 90 points or more a triple, 50 or more a double, any other
            points a single, and none a <strong>strikeout</strong>.
          </li>
          <li>
            The <strong>Daily lineup</strong> is the same {DAILY_QUESTIONS} questions for everyone, {DAILY_TIMER} seconds each, one try a
            day. Missed one? Play it from <strong>Past lineups</strong>.
          </li>
        </ol>
        <button className={`${ui.btn} ${ui.primary}`} type="button" onClick={onClose} autoFocus style={{ width: "100%" }}>
          Got it
        </button>
      </div>
    </div>
  );
}
