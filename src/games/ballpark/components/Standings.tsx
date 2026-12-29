import type { PublicPlayer } from "../protocol";
import Medal, { medalPlaces } from "../../../lib/ui/Medal";
import RowEnd, { type RowEndProps } from "../../../lib/rooms/RowEnd";
import YourName from "../../../lib/rooms/YourName";
import ui from "../../../lib/ui/ui.module.css";
import styles from "./Standings.module.css";
import { ReadyMark } from "../../../lib/rooms/Ready";
import type { ReadyCheck } from "../../../lib/rooms/protocol";
import HostCrown from "../../../lib/rooms/HostCrown";

interface Props {
  players: PublicPlayer[];
  you: string | null;
  title: string;
  /** In the lobby: what each player's row ends with (RowEnd.tsx). */
  rowEnd?: Omit<RowEndProps, "player">;
  /** In the lobby: list players in join order, without ranks or scores. */
  lobby?: boolean;
  /** At the end: gold, silver and bronze medals instead of rank numbers for the top 3 (ties share a medal). */
  medals?: boolean;
  /** In the lobby: change your own name (Edit on your row). */
  onRename?: (name: string) => void;
  /** Between games: who's ready for the next one. */
  ready?: ReadyCheck | null;
}

/** Everyone in the room: in the lobby, and with their totals, highest first, at the end. */
export default function Standings({ players, you, title, rowEnd, lobby, medals, onRename, ready = null }: Props) {
  const sorted = lobby ? players : [...players].sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
  const places = medals ? medalPlaces(sorted.map((p) => p.score)) : [];
  return (
    <section className={lobby ? ui.panel : `${ui.panel} ${styles.board}`}>
      <h3 className={lobby ? ui.label : styles.title}>{title}</h3>
      <ol className={styles.list}>
        {sorted.map((p, i) => (
          <li key={p.id} className={`${styles.item} ${p.id === you ? styles.you : ""} ${p.connected ? "" : styles.away}`}>
            {!lobby &&
              (places[i] ? (
                <span className={styles.rank}>
                  <Medal place={places[i]!} size={26} />
                </span>
              ) : (
                <span className={`${styles.rank} ${ui.digits}`}>{medals ? 1 + sorted.filter((o) => o.score > p.score).length : i + 1}</span>
              ))}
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
            {!lobby && <ReadyMark check={ready} id={p.id} />}
            {!lobby && <span className={`${styles.score} ${ui.digits}`}>{p.score}</span>}
            {rowEnd && <RowEnd player={p} {...rowEnd} />}
          </li>
        ))}
      </ol>
    </section>
  );
}
