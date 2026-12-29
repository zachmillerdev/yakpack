import type { ReactNode } from "react";
import SoundToggle from "../ui/SoundToggle";
import ui from "../ui/ui.module.css";
import LeaveRoom from "./LeaveRoom";
import styles from "./RoomFooter.module.css";

/**
 * The bottom of every game's room: the code on the left, and sound and Leave on the right, always the same
 * size. A game only brings its colours, so a new button goes here and not in a game.
 */
export default function RoomFooter({
  code,
  onLeave,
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
      <span className={styles.label}>
        {label ??
          (code && (
            <>
              Room <span className={codeClass}>{code}</span>
            </>
          ))}
      </span>
      <span className={styles.buttons}>
        {sound && <SoundToggle className={`${styles.icon} ${buttonClass}`} />}
        <LeaveRoom className={`${ui.btn} ${buttonClass}`} onLeave={onLeave} title={leaveTitle}>
          {leaveLabel}
        </LeaveRoom>
      </span>
    </div>
  );
}
