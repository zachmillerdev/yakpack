import type { PublicPlayer } from "../protocol";
import RowEnd, { type RowEndProps } from "../../../lib/rooms/RowEnd";
import YourName from "../../../lib/rooms/YourName";
import HostCrown from "../../../lib/rooms/HostCrown";
import ui from "../../../lib/ui/ui.module.css";
import styles from "./Players.module.css";

interface Props {
  players: PublicPlayer[];
  you: string | null;
  title: string;
  /** What each player's row ends with (RowEnd.tsx). */
  rowEnd: Omit<RowEndProps, "player">;
  /** Change your own name (Edit on your row). */
  onRename?: (name: string) => void;
}

/** Everyone in the lobby, in the order they joined. */
export default function Players({ players, you, title, rowEnd, onRename }: Props) {
  return (
    <section className={ui.panel}>
      <h3 className={ui.label}>{title}</h3>
      <ol className={styles.list}>
        {players.map((p) => (
          <li key={p.id} className={`${styles.item} ${p.id === you ? styles.you : ""} ${p.connected ? "" : styles.away}`}>
            {p.id === you && onRename ? (
              <YourName
                name={p.name}
                nameClass={styles.name}
                tags={p.isHost && <HostCrown />}
                others={players.filter((o) => o.id !== you).map((o) => o.name)}
                onRename={onRename}
              />
            ) : (
              <span className={styles.name}>
                {p.name}
                {p.isHost && <HostCrown />}
                {!p.connected && <span className={styles.tag}>Away</span>}
              </span>
            )}
            <RowEnd player={p} {...rowEnd} />
          </li>
        ))}
      </ol>
    </section>
  );
}
