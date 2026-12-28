// Pieces several of a Dibs room's screens share.
import { PLAYER_COLORS, type PublicPlayer } from "../protocol";
import { useRoom } from "../lib/useRoom";
import styles from "../Dibs.module.css";

export type Send = ReturnType<typeof useRoom>["send"];
export type Pending = ReturnType<typeof useRoom>["pending"];

export const dot = (p: PublicPlayer | undefined) => (
  <span className={styles.dot} style={{ background: p ? PLAYER_COLORS[p.color % PLAYER_COLORS.length] : undefined }} aria-hidden="true" />
);
