// Pieces several of a Her name room's screens share.
import { useSyncExternalStore } from "react";
import { PLAYER_COLORS, type PublicPlayer } from "../protocol";
import type { useRoom } from "../lib/useRoom";
import r from "./Room.module.css";

export type Send = ReturnType<typeof useRoom>["send"];
export type Pending = ReturnType<typeof useRoom>["pending"];

export const colorOf = (player?: PublicPlayer) => PLAYER_COLORS[(player?.color ?? 0) % PLAYER_COLORS.length];

export const Dot = ({ player }: { player?: PublicPlayer }) => (
  <i className={r.dot} style={{ background: colorOf(player) }} aria-hidden="true" />
);

/** A player has answered. */
export const Tick = () => (
  <span className={r.tick} role="img" aria-label="Answered">
    ✓
  </span>
);

const PETALS = [0, 1, 2, 3, 4].map((i) => (i * 2 * Math.PI) / 5 - Math.PI / 2);

/** A player's flower, in their colour. */
export const Flower = ({ player }: { player: PublicPlayer }) => (
  <svg className={r.flower} viewBox="-14 -14 28 28" aria-hidden="true">
    {PETALS.map((a) => (
      <circle key={a} cx={6.6 * Math.cos(a)} cy={6.6 * Math.sin(a)} r="6" fill={colorOf(player)} />
    ))}
    <circle r="4" fill="#ffd84d" />
  </svg>
);

const wide = () => window.matchMedia("(min-width: 900px)");
const onWide = (changed: () => void) => {
  const query = wide();
  query.addEventListener("change", changed);
  return () => query.removeEventListener("change", changed);
};
/** Whether there's room for the garden's flowers side by side. */
export const useWide = () => useSyncExternalStore(onWide, () => wide().matches);
