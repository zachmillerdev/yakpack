import styles from "../Wildcard.module.css";

/** The round's category on a cream card: the round number (in a room), the category, its note, and the time left. */
export function CategoryCard({
  title,
  note,
  left,
  seconds,
  kicker,
  strip = false,
}: {
  title?: string;
  note?: string | null;
  /** Seconds left (null: no clock). */
  left: number | null;
  seconds: number;
  kicker?: string;
  /** A short strip across the screen in place of the tall card (a room's round, with the table under it). */
  strip?: boolean;
}) {
  return (
    <div className={`${styles.catCard} ${strip ? styles.catStrip : ""}`}>
      {kicker && <span className={styles.catKicker}>{kicker}</span>}
      <h2 className={styles.prompt}>{title ?? "A new category"}</h2>
      {note && <p className={styles.note}>{note}</p>}
      {left != null && seconds > 0 && (
        <div className={styles.tick}>
          <i aria-hidden="true">
            <b style={{ width: `${(100 * left) / seconds}%` }} />
          </i>
          <span aria-label={`${left} seconds left`}>{left}s</span>
        </div>
      )}
    </div>
  );
}
