import type { PublicPlayer } from "../protocol";
import Medal, { medalPlaces } from "../../../lib/ui/Medal";
import YourName, { RemovePlayer } from "../../../lib/rooms/YourName";
import ui from "../../../lib/ui/ui.module.css";
import styles from "./Standings.module.css";
import { ReadyMark } from "../../../lib/rooms/Ready";
import type { ReadyCheck } from "../../../lib/rooms/protocol";
import HostCrown from "../../../lib/rooms/HostCrown";

interface Props {
  players: PublicPlayer[];
  you: string | null;
  /** Total possible points so far, to show "out of". */
  outOf?: number;
  title?: string;
  /** Show who has locked in a guess (during a question). */
  showAnswered?: boolean;
  /** Host-only: remove a player. */
  onKick?: (id: string) => void;
  /** In the lobby: list players in join order, without ranks or scores. */
  lobby?: boolean;
  /** At the end: gold, silver and bronze medals instead of rank numbers for the top 3 (ties share a medal). */
  medals?: boolean;
  /** In the lobby: change your own name (Edit on your row). */
  onRename?: (name: string) => void;
  /** Between games: who's ready for the next one. */
  ready?: ReadyCheck | null;
}

/** The scoreboard: everyone's total, highest first. */
export default function Standings({
  players,
  you,
  outOf,
  title = "Scoreboard",
  showAnswered,
  onKick,
  lobby,
  medals,
  onRename,
  ready = null,
}: Props) {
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
                mark={<ReadyMark check={ready} id={p.id} />}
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
            {showAnswered && <span className={p.answered ? styles.answered : styles.waiting}>{p.answered ? "✓ In" : "Thinking…"}</span>}
            {!lobby && <ReadyMark check={ready} id={p.id} />}
            {!lobby && (
              <span className={`${styles.score} ${ui.digits}`}>
                {p.score}
                {outOf ? <span className={styles.outOf}>/{outOf}</span> : null}
              </span>
            )}
            {lobby && p.id !== you && <ReadyMark check={ready} id={p.id} space={!onKick} />}
            {onKick && p.id !== you && <RemovePlayer name={p.name} onRemove={() => onKick(p.id)} />}
          </li>
        ))}
      </ol>
    </section>
  );
}
