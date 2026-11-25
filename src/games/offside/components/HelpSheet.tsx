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
            Pick Premier League players to get the most of one stat. Each round has one rule: <strong>a max</strong> on another stat, or{" "}
            <strong>one kind of player</strong> ("Spanish players only").
          </li>
          <li>Break it and you're offside: go over the max and your score drops; a pick that doesn't fit scores nothing.</li>
          <li>
            <strong>Daily lineup:</strong> pick {TEAM_SIZE} players. Each pick is final.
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
