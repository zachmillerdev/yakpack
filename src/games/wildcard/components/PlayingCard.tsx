import type { CSSProperties } from "react";
import { TIERS, type Suit, type TierIndex } from "../settings";
import SuitIcon from "./SuitIcon";
import styles from "../Wildcard.module.css";

/**
 * One round's card. Played: the whole card in its tier's color and finish, its points big at the top, the animal, its
 * tier (or the category) at the foot, and its suit in two corners; gold with sparkles for a wildcard. Not played: `now`
 * (dashed, the round being played), `faceDown` (a red card back, a round to come) or `empty` (no answer).
 */
export default function PlayingCard({
  tier,
  name,
  foot,
  suit,
  state,
  corner,
  className = "",
}: {
  tier?: TierIndex | null;
  name?: string | null;
  /** Under the name: the tier's name by default. */
  foot?: string;
  /** The animal's group, in the corners. */
  suit?: Suit | null;
  state?: "now" | "faceDown" | "empty";
  /** The corner, in place of the points (a round's number). */
  corner?: string;
  className?: string;
}) {
  const played = tier != null && !state;
  const cls = state ? styles[state] : played ? styles[`t${tier}`] : styles.empty;
  // The longest word's letters, so a long one (Secretarybird) shrinks to fit rather than breaking.
  const long = Math.max(1, ...(name ?? "").split(/[\s-]+/).map((word) => word.length));
  return (
    <div className={`${styles.card} ${cls} ${className}`}>
      {played && suit && (
        <>
          <SuitIcon suit={suit} className={`${styles.suit} ${styles.suitTop}`} />
          <SuitIcon suit={suit} className={`${styles.suit} ${styles.suitBottom}`} />
        </>
      )}
      {played && tier === 4 && (
        <>
          <SuitIcon suit="spark" className={`${styles.spark} ${styles.spark1}`} />
          <SuitIcon suit="spark" className={`${styles.spark} ${styles.spark2}`} />
          <SuitIcon suit="spark" className={`${styles.spark} ${styles.spark3}`} />
        </>
      )}
      <span className={styles.pts}>
        {corner ??
          (played ? (
            <>
              <small>+</small>
              {TIERS[tier].points}
            </>
          ) : state === "empty" ? (
            <>
              <small>+</small>0
            </>
          ) : (
            ""
          ))}
      </span>
      <span className={styles.ans} style={{ "--long": long } as CSSProperties}>
        {name ?? (state === "now" ? "Now" : state === "empty" ? "–" : "")}
      </span>
      <span className={styles.cat}>{foot ?? (played ? TIERS[tier].name : "")}</span>
    </div>
  );
}
