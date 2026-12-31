// A room's garden: a flower for each player, as tall as their points. In a list on a phone, each lying on its side under the
// player's name; side by side in a flower bed on wider screens and the TV.
import { useEffect, useState, type CSSProperties } from "react";
import type { Answer, PublicPlayer } from "../protocol";
import { plants } from "../lib/reveal";
import { Flower, Tick } from "./roomParts";
import r from "./Room.module.css";

interface Props {
  players: PublicPlayer[];
  you: string;
  /** Side by side (a wide screen, the TV). */
  bed: boolean;
  tv?: boolean;
  /** At a reveal: the round's answers, whose flowers have grown so far, and whether they're in their new order. */
  answers?: Answer[];
  grown?: Set<string>;
  moved?: boolean;
  /** During a round (the TV): a ✓ over each flower whose player has answered. */
  ticks?: boolean;
}

/** Letters in a woman's name past which it's smaller in a phone's list, to show it all. */
const LONG = 20;

export default function RoomGarden({ players, you, bed, tv = false, answers = [], grown, moved = true, ticks = false }: Props) {
  const garden = plants(players, answers);
  return (
    <ul className={`${bed ? r.bed : r.list} ${tv ? r.tvBed : ""}`} style={{ "--n": players.length } as CSSProperties}>
      {garden.plants.map(({ player, before, named, from, to }) => {
        const up = !!grown?.has(player.id);
        const total = up ? player.score : before;
        const size = {
          "--old": before / garden.full,
          "--new": up && named ? named.points / garden.full : 0,
          "--shift": moved ? 0 : from - to,
        } as CSSProperties;
        return (
          <li key={player.id} className={player.id === you ? r.you : ""} style={size}>
            <span className={r.who}>{player.id === you ? "You" : player.name}</span>
            <span className={r.answer}>
              {ticks && player.answered && <Tick />}
              {up &&
                (named ? (
                  <>
                    <span className={`${r.her} ${named.name.length > LONG ? r.long : ""}`}>{named.name}</span>{" "}
                    <b className={r.plus}>+{named.points}</b>
                  </>
                ) : (
                  <span className={r.her}>No answer</span>
                ))}
            </span>
            <span className={r.plant}>
              <i className={r.old} />
              <i className={r.new} />
              <Flower player={player} />
              <b className={r.total}>
                <Count to={total} />
              </b>
            </span>
          </li>
        );
      })}
    </ul>
  );
}

const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** A total, counting up when it changes, as its flower grows. */
function Count({ to }: { to: number }) {
  const [shown, setShown] = useState(to);
  useEffect(() => {
    if (shown === to) return;
    const from = shown;
    const start = performance.now();
    const ms = calm() ? 1 : 600;
    let frame = requestAnimationFrame(function count(now) {
      const p = Math.min(1, Math.max(0, now - start) / ms);
      setShown(Math.round(from + (to - from) * (1 - (1 - p) ** 3)));
      if (p < 1) frame = requestAnimationFrame(count);
    });
    return () => cancelAnimationFrame(frame);
    // Only a new total starts it (not each number on the way there).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [to]);
  return <>{shown}</>;
}
