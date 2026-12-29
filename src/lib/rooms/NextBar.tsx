import { type ReactNode, useEffect, useState } from "react";
import { focusOnLoad } from "../focusOnLoad";
import BusyButton from "../ui/BusyButton";
import { useTap } from "../useTap";
import styles from "./NextBar.module.css";

/** Taps are ignored for this long after a screen opens, so a double tap on the last one's button can't press this one's. */
const SETTLE_MS = 900;

/** Whether a screen's been open long enough for a tap to be meant for it. */
export function useSettled(): boolean {
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(true), SETTLE_MS);
    return () => clearTimeout(timer);
  }, []);
  return settled;
}

/**
 * Under a round's answers and its standings: the host's button to move on, and who everyone else is waiting for. On a
 * phone it's always at the bottom of the screen. Give each screen's its own `key`, so it settles again.
 */
export default function NextBar({
  room,
  isHost,
  busy,
  disabled = false,
  onNext,
  waiting,
  className = "",
  children,
}: {
  room: { players: { name: string; isHost: boolean }[] };
  isHost: boolean;
  /** It's been pressed, and the room hasn't answered yet. */
  busy: boolean;
  disabled?: boolean;
  onNext: () => void;
  /** What everyone else reads, in place of "Waiting for Ann…". */
  waiting?: string;
  className?: string;
  children: ReactNode;
}) {
  const settled = useSettled();
  const tap = useTap(() => {
    if (settled && !busy && !disabled) onNext();
  });
  return (
    <div className={`${styles.bar} ${className}`}>
      {isHost ? (
        <BusyButton type="button" busy={busy} disabled={disabled} settling={!settled} autoFocus={focusOnLoad()} {...tap}>
          {children}
        </BusyButton>
      ) : (
        <p>{waiting ?? `Waiting for ${room.players.find((p) => p.isHost)?.name ?? "the host"}…`}</p>
      )}
    </div>
  );
}
