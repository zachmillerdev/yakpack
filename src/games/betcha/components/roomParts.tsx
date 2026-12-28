// Pieces every step of a face-off uses: who's playing, the category, the clock and the bid.
import type { CSSProperties, ReactNode } from "react";
import { type Faceoff, PLAYER_COLORS, type PublicPlayer, type RoomView } from "../protocol";
import { judgeLine } from "../lib/text";
import { useNow, useRoom } from "../lib/useRoom";
import styles from "../Betcha.module.css";

export type Send = ReturnType<typeof useRoom>["send"];
export type Pending = ReturnType<typeof useRoom>["pending"];
export type Notice = ReturnType<typeof useRoom>["notice"];

export interface Ctx {
  room: RoomView;
  fo: Faceoff;
  you: string;
  isHost: boolean;
  send: Send;
  /** What you've sent that the room hasn't answered yet. */
  pending: Pending;
}

export const colorOf = (p: PublicPlayer | undefined) => PLAYER_COLORS[p?.color ?? 0];

export function Dot({ player, big }: { player: PublicPlayer | undefined; big?: boolean }) {
  return (
    <span className={`${styles.dot} ${big ? styles.dotBig : ""}`} style={{ "--c": colorOf(player) } as CSSProperties} aria-hidden="true" />
  );
}

export const player = (room: RoomView, id: string | null) => room.players.find((p) => p.id === id);
export const nameOf = (room: RoomView, id: string | null) => player(room, id)?.name ?? "Someone";

/** Who's playing whom, with "Face-off 2 of 6" above. */
export function VsBar({ room, fo, right }: { room: RoomView; fo: Faceoff; right?: ReactNode }) {
  const a = player(room, fo.a);
  const b = player(room, fo.b);
  return (
    <div className={styles.head}>
      <div className={styles.headTop}>
        <span className={styles.kicker}>
          Face-off {fo.index + 1} of {fo.count}
        </span>
        {right}
      </div>
      <div className={styles.vs}>
        <span className={styles.who}>
          <Dot player={a} />
          {a?.name}
        </span>
        <span className={styles.vsMark}>vs</span>
        <span className={`${styles.who} ${styles.whoRight}`}>
          <Dot player={b} />
          {b?.name}
        </span>
      </div>
    </div>
  );
}

/** The category, and how many are on the list, or for an open one, who judges it (`noJudge`: said elsewhere). */
export function CategoryTitle({
  room,
  fo,
  you,
  small,
  noJudge,
}: {
  room: RoomView;
  fo: Faceoff;
  you: string;
  small?: boolean;
  noJudge?: boolean;
}) {
  return (
    <div>
      <h2 className={`${styles.category} ${small ? styles.categorySmall : ""}`}>{fo.category.title}</h2>
      {!(fo.category.total == null && noJudge) && (
        <p className={styles.count}>{fo.category.total == null ? judgeLine(room, fo, you) : `${fo.category.total} on the list`}</p>
      )}
    </div>
  );
}

/** Seconds left until `deadline`, and a bar that empties. */
export function Clock({
  deadline,
  at,
  seconds,
  color,
  label,
}: {
  deadline: number | null;
  /** Stopped at this time, rather than now. */
  at?: number;
  seconds: number;
  color?: string;
  label?: ((s: number) => string) | false;
}) {
  const live = useNow(true);
  const now = at ?? live;
  const ms = Math.max(0, (deadline ?? now) - now);
  const s = Math.ceil(ms / 1000);
  return (
    <div className={`${styles.clock} ${s <= 3 ? styles.clockLow : ""}`}>
      {label !== false && <span>{label ? label(s) : `${s}s`}</span>}
      <span className={styles.bar} style={{ "--c": color ?? "var(--chalk)" } as CSSProperties}>
        <i style={{ width: `${Math.min(100, (100 * ms) / (seconds * 1000))}%` }} />
      </span>
    </div>
  );
}

export const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

/** A bid, as a ticket: "Ann says: Betcha I can name 9". Pops each time it goes up. */
export function Ticket({ room, fo, you }: { room: RoomView; fo: Faceoff; you: string }) {
  if (!fo.bid) return null;
  const by = player(room, fo.bid.by);
  return (
    <div key={fo.bid.n} className={`${styles.ticket} ${styles.pop}`} style={{ "--c": colorOf(by) } as CSSProperties}>
      <span className={styles.say}>
        {by?.id === you ? "You say" : `${by?.name} says`}
        <small>Betcha I can name</small>
      </span>
      <span className={styles.ticketN}>{fo.bid.n}</span>
    </div>
  );
}
