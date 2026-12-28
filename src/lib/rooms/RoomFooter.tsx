import type { ReactNode } from "react";
import SoundToggle from "../ui/SoundToggle";
import ui from "../ui/ui.module.css";
import LeaveRoom from "./LeaveRoom";
import styles from "./RoomFooter.module.css";

/**
 * The bottom of every game's room: the code on the left, and How to play, sound and Leave on the right, always the same
 * size. A game only brings its colours, so a new button goes here and not in a game.
 */
export default function RoomFooter({
  code,
  onLeave,
  onHelp,
  sound = true,
  label,
  leaveLabel,
  leaveTitle,
  className = "",
  codeClass = "",
  buttonClass = "",
}: {
  /** Null in the lobby, which shows it big at the top already. */
  code: string | null;
  onLeave: () => void;
  /** Adds the "?". */
  onHelp?: () => void;
  /** Off in a game that makes no sound on phones. */
  sound?: boolean;
  /** In place of the code, in a Daily. */
  label?: ReactNode;
  leaveLabel?: string;
  leaveTitle?: string;
  className?: string;
  codeClass?: string;
  buttonClass?: string;
}) {
  return (
    <div className={`${styles.footer} ${className}`} data-room-footer>
      <span>
        {label ??
          (code && (
            <>
              Room <span className={codeClass}>{code}</span>
            </>
          ))}
      </span>
      <span className={styles.buttons}>
        {onHelp && (
          <button
            className={`${ui.btn} ${styles.icon} ${buttonClass}`}
            type="button"
            aria-label="How to play"
            title="How to play"
            onClick={onHelp}
          >
            ?
          </button>
        )}
        {sound && <SoundToggle className={`${styles.icon} ${buttonClass}`} />}
        <LeaveRoom className={`${ui.btn} ${buttonClass}`} onLeave={onLeave} title={leaveTitle}>
          {leaveLabel}
        </LeaveRoom>
      </span>
    </div>
  );
}
