// The end of the game: the last round's points go up, then who won.
import type { RoomView } from "../protocol";
import { ReadyBar } from "../../../lib/rooms/Ready";
import ui from "../../../lib/ui/ui.module.css";
import styles from "../Hivemind.module.css";
import { useFinal } from "./Climb";
import type { Send } from "./roomParts";

/** `climbs`: straight from the last reveal, so its points are still to go up. */
export function Over({ room, you, send, climbs }: { room: RoomView; you: string; send: Send; climbs: boolean }) {
  const { title, rows } = useFinal(room, you, climbs);
  return (
    <>
      <section className={`${ui.panel} ${styles.center}`}>
        <h2 className={styles.winner}>{title}</h2>
        <ReadyBar className={styles.startRow} center room={room} you={you} send={send} again />
      </section>
      <section className={ui.panel}>{rows}</section>
    </>
  );
}
