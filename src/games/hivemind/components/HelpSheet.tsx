import { useEffect } from "react";
import { MAX_PLAYERS, MIN_PLAYERS } from "../settings";
import ui from "../../../lib/ui/ui.module.css";
import sheet from "../../../lib/daily/DailyPages.module.css";
import styles from "../Hivemind.module.css";
import { focusOnLoad } from "../../../lib/focusOnLoad";

/** How to play (the ? button in the header): a sheet that slides up on phones, a dialog with ✕ on wider screens. */
export default function HelpSheet({ onClose }: { onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className={sheet.sheetBack} onClick={onClose}>
      <div
        className={`${sheet.sheet} ${styles.help}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="help-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className={sheet.grab} aria-hidden="true" />
        <div className={sheet.sheetHead}>
          <h2 id="help-title" className={sheet.sheetTitle}>
            How to play
          </h2>
          <button className={sheet.close} type="button" aria-label="Close" onClick={onClose}>
            ✕
          </button>
        </div>
        <ol>
          <li>Each round is a category, like “A pizza topping”. Everyone locks in one answer.</li>
          <li>
            <strong>Matching:</strong> you want to say what someone else says. <strong>Unique:</strong> you want to be the only one.
          </li>
          <li>Bet on how sure you are. With 10 rounds, your bets are 1 to 10, and each can be used once.</li>
          <li>Right? You score your bet. Wrong? You score nothing.</li>
          <li>
            In Matching, your bet is multiplied by how many of you said it. If you bet 5 and 3 players said it, including you, you score{" "}
            <strong>15</strong>.
          </li>
          <li>No answer in time uses up your lowest bet.</li>
        </ol>
        <p className={styles.credit}>
          {MIN_PLAYERS} to {MAX_PLAYERS} players. Matches are found for you, and the host has the final say.
        </p>
        <button className={`${ui.btn} ${ui.primary}`} type="button" onClick={onClose} autoFocus={focusOnLoad()} style={{ width: "100%" }}>
          Got it
        </button>
      </div>
    </div>
  );
}
