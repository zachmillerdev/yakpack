// Pieces several of a Wildcard room's screens share.
import type { ReactNode } from "react";
import { PLAYER_COLORS, type PublicPlayer, type RoomView } from "../protocol";
import { getCategory } from "../categories";
import { useRoom } from "../lib/useRoom";
import r from "./Room.module.css";

export type Send = ReturnType<typeof useRoom>["send"];
export type Pending = ReturnType<typeof useRoom>["pending"];

export const Dot = ({ player }: { player?: PublicPlayer }) => (
  <i className={r.dot} style={{ background: PLAYER_COLORS[(player?.color ?? 0) % PLAYER_COLORS.length] }} aria-hidden="true" />
);

/** "Round 2 of 5" and the category, on the felt. */
export function RoundHead({ room }: { room: RoomView }) {
  const category = room.category ? getCategory(room.category) : undefined;
  return (
    <div className={r.head}>
      <span className={r.kicker}>
        Round {room.index + 1} of {room.count}
      </span>
      <h2 className={r.title}>{category?.title ?? "A new category"}</h2>
    </div>
  );
}

/** Everyone's place at the table: you first, then the others in the order they joined. */
export function seats(room: RoomView, you: string): PublicPlayer[] {
  return [...room.players].sort((a, b) => (a.id === you ? -1 : b.id === you ? 1 : 0));
}

/** A player's place at the table: their card, then their name (and score) under it. */
export function Seat({
  player,
  you,
  score,
  named = true,
  children,
}: {
  player: PublicPlayer;
  you: string;
  score?: ReactNode;
  /** Off when you're playing alone: it can only be you. */
  named?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={r.seat}>
      {children}
      {named && (
        <span className={r.seatName}>
          <Dot player={player} />
          <span>{player.id === you ? "You" : player.name}</span>
        </span>
      )}
      {score != null && <span className={r.seatScore}>{score}</span>}
    </div>
  );
}

/** Whether the device asks for less motion: the points then land at once. */
export const stillMotion = () => !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
