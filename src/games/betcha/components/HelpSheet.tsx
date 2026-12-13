import { useEffect } from "react";
import { BET_POINTS, MAX_PLAYERS } from "../settings";
import ui from "../../ballpark/components/ui.module.css";
import sheet from "../../../lib/daily/DailyPages.module.css";
import styles from "../Betcha.module.css";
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
          <li>Two players face off over a category, like “Countries starting with B”.</li>
          <li>Take turns bidding: “Betcha I can name 5.” Each bid must go higher.</li>
          <li>When you don't believe it, say “Prove it!”</li>
          <li>Name enough before time's up and you score your bid. Fall short and the caller scores it.</li>
          <li>
            Sitting out? Bet on it: +{BET_POINTS} if you're right, −{BET_POINTS} if not.
          </li>
        </ol>
        <p className={styles.credit}>2 to {MAX_PLAYERS} players. Everyone faces everyone once a round.</p>
        <button className={`${ui.btn} ${ui.primary}`} type="button" onClick={onClose} autoFocus={focusOnLoad()} style={{ width: "100%" }}>
          Got it
        </button>
      </div>
    </div>
  );
}
