import { useEffect } from "react";
import { MAX_PLAYERS, PER_ONE_OVER, SMALL_LIMIT, TEAM_SIZE } from "../settings";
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
            Each question asks for the most of one thing (⚽ goals, 👕 games) <strong>without going over a limit</strong> on another (🏆
            titles, 👕 games, 🏟️ clubs). All Premier League only.
          </li>
          <li>
            The <strong>Daily</strong>: pick {TEAM_SIZE} players, one at a time. The limit is for your whole team. Each pick is final, and
            its numbers show as soon as you add it.
          </li>
          <li>
            Go over the limit and you're <strong>offside</strong>: your score shrinks. Under a small limit, each one over costs{" "}
            {PER_ONE_OVER * 100}% (limits under {SMALL_LIMIT}); under a big one, going 10% over costs 10%.
          </li>
          <li>Your score is your team's total. See how you compare with everyone else, and the best possible team.</li>
          <li>
            <strong>With friends</strong> (up to {MAX_PLAYERS}): one player a question, against the clock. Picks stay hidden until
            everyone's in. The best possible answer scores 100.
          </li>
        </ol>
        <p className={styles.credit}>
          Stats from Wikipedia, through the 2025–26 season. They can be a game or a goal off the official ones.
        </p>
        <button className={`${ui.btn} ${ui.primary}`} type="button" onClick={onClose} autoFocus style={{ width: "100%" }}>
          Got it
        </button>
      </div>
    </div>
  );
}
