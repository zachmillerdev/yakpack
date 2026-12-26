// What phones show while a TV plays a Dibs round's reveal.
import { useEffect, useState } from "react";
import type { RoomView } from "../protocol";
import { FAST, RevealButtons, revealMs } from "./Reveal";
import { TvIcon } from "../../../lib/rooms/tv/TvCard";
import ui from "../../../lib/ui/ui.module.css";
import styles from "../Dibs.module.css";

/** How long phones wait past the reveal's expected end for the TV to say it's done, before moving on without it. */
const TV_LATE_MS = 5_000;

/**
 * With a TV, the reveal plays there: phones wait until the TV says it's done (the room passes it on: revealDone), then
 * show the standings, all at once. A TV's browser runs behind, so phones don't go by the clock, unless the TV never
 * says (it's gone, say): then they move on a little after it should have finished. The host can still change its speed
 * or skip it, for everyone.
 */
export function RevealOnTv({
  room,
  onDone,
  onSkip,
  onSpeed,
}: {
  room: RoomView;
  onDone: () => void;
  onSkip?: () => void;
  onSpeed?: (fast: boolean) => void;
}) {
  // When the reveal ends: it starts at the room's speed, and changed part way, what's left of it takes half (or twice)
  // as long, as on the TV.
  const [end, setEnd] = useState(() => Date.now() + revealMs(room.claims) / (room.revealFast ? FAST : 1));
  const fast = room.revealFast;
  const [wasFast, setWasFast] = useState(fast);
  if (fast !== wasFast) {
    setWasFast(fast);
    setEnd((e) => {
      const left = Math.max(0, e - Date.now());
      return Date.now() + (fast ? left / FAST : left * FAST);
    });
  }
  useEffect(() => {
    const id = setTimeout(onDone, Math.max(0, end + TV_LATE_MS - Date.now()));
    return () => clearTimeout(id);
  }, [end, onDone]);
  return (
    <section className={`${ui.panel} ${styles.onTv}`} role="status">
      <TvIcon />
      <p>Time's up! Watch the TV for who got what.</p>
      <RevealButtons fast={room.revealFast} onSpeed={onSpeed} onSkip={onSkip} />
    </section>
  );
}
