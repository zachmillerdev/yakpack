import type { PublicPlayer } from "../protocol";
import Medal, { medalPlaces } from "./Medal";
import YourName from "../../../lib/rooms/YourName";
import ui from "./ui.module.css";
import styles from "./Standings.module.css";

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
}

/** The scoreboard: everyone's total, highest first. */
export default function Standings({ players, you, outOf, title = "Scoreboard", showAnswered, onKick, lobby, medals, onRename }: Props) {
  const sorted = lobby ? players : [...players].sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
  const places = medals ? medalPlaces(sorted.map((p) => p.score)) : [];
  return (
    <section className={`${ui.panel} ${styles.board}`}>
      <h3 className={styles.title}>{title}</h3>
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
                tags={
                  <>
                    {p.isHost && <span className={styles.tag}>Host</span>}
                    <span className={styles.tag}>You</span>
                  </>
                }
                others={players.filter((o) => o.id !== you).map((o) => o.name)}
                onRename={onRename}
              />
            ) : (
              <span className={styles.name}>
                {p.name}
                {p.isHost && <span className={styles.tag}>Host</span>}
                {p.id === you && <span className={styles.tag}>You</span>}
                {!p.connected && <span className={styles.tag}>Away</span>}
              </span>
            )}
            {showAnswered && <span className={p.answered ? styles.answered : styles.waiting}>{p.answered ? "✓ In" : "Thinking…"}</span>}
            {!lobby && (
              <span className={`${styles.score} ${ui.digits}`}>
                {p.score}
                {outOf ? <span className={styles.outOf}>/{outOf}</span> : null}
              </span>
            )}
            {onKick && p.id !== you && (
              <button className={`${ui.btn} ${ui.danger}`} type="button" onClick={() => onKick(p.id)} aria-label={`Remove ${p.name}`}>
                Remove
              </button>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}
