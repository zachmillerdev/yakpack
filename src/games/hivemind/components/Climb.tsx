// The standings after a round, on phones and on a TV: the round's points go up match by match (see climb.ts), and the players
// change places as they do.
import { useEffect, useState } from "react";
import type { RoomView } from "../protocol";
import { climbAt, climbMs, stepsOf } from "../lib/climb";
import { pointsOf } from "../rules";
import { play } from "../../../lib/sound";
import ui from "../../../lib/ui/ui.module.css";
import styles from "../Hivemind.module.css";
import { Dot, NextBar, type Pending, type Send } from "./roomParts";

/** The time since this opened, until `end`. With less motion, it's at the end at once. */
function useElapsed(end: number): number {
  const [ms, setMs] = useState(() => (window.matchMedia("(prefers-reduced-motion: reduce)").matches ? end : 0));
  const done = ms >= end;
  useEffect(() => {
    if (done) return;
    const from = performance.now();
    let frame = requestAnimationFrame(function tick(now) {
      setMs(Math.min(end, Math.max(0, now - from)));
      frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [done, end]);
  return ms;
}

/** `you` is null on a TV. */
export function Climb({ room, you }: { room: RoomView; you: string | null }) {
  const [steps] = useState(() => stepsOf(room));
  const at = climbAt(steps, useElapsed(climbMs(steps)));
  const on = steps[at.step];

  // The room's sound, so it's on the TV when there is one.
  const loud = !you || room.screens === 0;
  useEffect(() => {
    if (at.step >= 0 && loud) play("right");
  }, [at.step, loud]);

  const players = room.players
    .map((p) => ({ ...p, before: p.score - pointsOf(room.answers, p.id) }))
    .sort((a, b) => b.score - a.score || b.before - a.before)
    .map((p) => ({ ...p, now: p.before + at.settled(p.id) }));
  // The rows are in their final order in the page (as a screen reader has them), and slide there from where they were.
  const ranked = [...players].sort((a, b) => b.now - a.now);

  return (
    <>
      {/* (Unique goes up all at once, with nothing to say.) */}
      {(!steps.length || steps[0]!.said) && (
        <p className={styles.climbSaid}>
          {on?.said ? (
            <span key={at.step}>
              <span className={styles.climbText}>{on.said}</span> <b className={styles.times}>×{on.times}</b>
            </span>
          ) : (
            !steps.length && <span>Nobody scored.</span>
          )}
        </p>
      )}
      <ol className={styles.climb}>
        {players.map((p, i) => {
          const gain = at.gain(p.id);
          return (
            <li
              key={p.id}
              className={on?.gains.has(p.id) ? styles.climbing : ""}
              style={{ transform: `translateY(${(ranked.indexOf(p) - i) * 100}%)` }}
            >
              <span className={styles.place}>{ranked.findIndex((o) => o.now === p.now) + 1}</span>
              {/* A bee, as the rows change places. */}
              <Dot player={p} bee={at.settled(p.id) > 0} />
              <span className={styles.climbName}>
                {p.name}
                {p.id === you && " (you)"}
              </span>
              <span className={styles.gain}>{gain > 0 && `+${gain}`}</span>
              <span className={styles.pts}>{p.before + at.points(p.id)}</span>
            </li>
          );
        })}
      </ol>
    </>
  );
}

/** The standings after a round, on a phone or computer. */
export function Scores({
  room,
  you,
  isHost,
  send,
  pending,
}: {
  room: RoomView;
  you: string;
  isHost: boolean;
  send: Send;
  pending: Pending;
}) {
  return (
    <>
      <section className={ui.panel}>
        <div className={styles.head}>
          <span>
            After round {room.index + 1} of {room.count}
          </span>
        </div>
        <h2 className={styles.category}>Standings</h2>
        <Climb room={room} you={you} />
      </section>
      <NextBar room={room} isHost={isHost} send={send} pending={pending}>
        {room.index + 1 === room.count ? "Final scores" : "Next round"}
      </NextBar>
    </>
  );
}
