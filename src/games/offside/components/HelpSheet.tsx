import { useEffect } from "react";
import { MAX_PLAYERS, TEAM_SIZE } from "../settings";
import ui from "../../ballpark/components/ui.module.css";
import sheet from "../../../lib/daily/DailyPages.module.css";
import styles from "../Offside.module.css";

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
          <li>
            Pick Premier League players to get the most of one stat <strong>without going over the limit</strong> on another.
          </li>
          <li>Go over and you're offside: your score drops.</li>
          <li>
            <strong>Daily:</strong> pick {TEAM_SIZE} players. Each pick is final.
          </li>
          <li>
            <strong>With friends:</strong> one player a round, up to {MAX_PLAYERS} players.
          </li>
        </ol>
        <p className={styles.credit}>Stats from Wikipedia.</p>
        <button className={`${ui.btn} ${ui.primary}`} type="button" onClick={onClose} autoFocus style={{ width: "100%" }}>
          Got it
        </button>
      </div>
    </div>
  );
}
