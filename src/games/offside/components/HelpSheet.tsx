import { useEffect } from "react";
import { MAX_PLAYERS, TEAM_SIZE } from "../settings";
import ui from "../../ballpark/components/ui.module.css";
import sheet from "../../../lib/daily/DailyPages.module.css";
import styles from "../Offside.module.css";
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
          <li>Pick players to rack up the biggest number.</li>
          <li>Each round has a rule. Break it and you're offside.</li>
          <li>
            <strong>Daily lineup:</strong> pick {TEAM_SIZE} players.
          </li>
          <li>
            <strong>With friends:</strong> up to {MAX_PLAYERS} of you, one pick each per round.
          </li>
        </ol>
        <p className={styles.credit}>Stats: Europe's top 5 leagues and the Champions League, 2012–13 to 2025–26. From Transfermarkt.</p>
        <button className={`${ui.btn} ${ui.primary}`} type="button" onClick={onClose} autoFocus={focusOnLoad()} style={{ width: "100%" }}>
          Got it
        </button>
      </div>
    </div>
  );
}
