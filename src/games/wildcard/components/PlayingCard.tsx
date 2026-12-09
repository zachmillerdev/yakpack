import { TIERS, type TierIndex } from "../settings";
import styles from "../Wildcard.module.css";

/**
 * One round's card. Played: the whole card in its tier's colour, its points big at the top, the animal, and its tier
 * (or the category) at the foot; gold for a wildcard. Not played: `now` (dashed, the round being played), `faceDown` (a red card back, a round to come) or `empty`
 * (no answer).
 */
export default function PlayingCard({
  tier,
  name,
  foot,
  state,
  corner,
  className = "",
}: {
  tier?: TierIndex | null;
  name?: string | null;
  /** Under the name: the tier's name by default. */
  foot?: string;
  state?: "now" | "faceDown" | "empty";
  /** The corner, in place of the points (a round's number). */
  corner?: string;
  className?: string;
}) {
  const played = tier != null && !state;
  const cls = state ? styles[state] : played ? styles[`t${tier}`] : styles.empty;
  return (
    <div className={`${styles.card} ${cls} ${className}`}>
      <span className={styles.pts}>
        {corner ??
          (played ? (
            <>
              <small>+</small>
              {TIERS[tier].points}
            </>
          ) : state === "empty" ? (
            "+0"
          ) : (
            ""
          ))}
      </span>
      <span className={styles.ans}>{name ?? (state === "now" ? "Now" : state === "empty" ? "–" : "")}</span>
      <span className={styles.cat}>{foot ?? (played ? TIERS[tier].name : "")}</span>
    </div>
  );
}
