// The standings after a round and at the end, on phones and on a TV: the round's points go up match by match (see climb.ts),
// and the players change places as they do.
import { useEffect, useState } from "react";
import type { RoomView } from "../protocol";
import { climbAt, climbMs, stepsOf } from "../lib/climb";
import { ReadyScore } from "../../../lib/rooms/Ready";
import { play } from "../../../lib/sound";
import ui from "../../../lib/ui/ui.module.css";
import styles from "../Hivemind.module.css";
import { Dot, NextBar, rightLine, WatchTv, type Pending, type Send } from "./roomParts";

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

/** The climb, as it goes. `plays`: off, it's over already. `quiet`: a TV plays its sounds. */
function useClimb(room: RoomView, plays = true, quiet = false) {
  const [steps] = useState(() => (plays ? stepsOf(room) : []));
  const end = plays ? climbMs(steps) : 0;
  const ms = useElapsed(end);
  const at = climbAt(steps, ms);
  useEffect(() => {
    if (at.step >= 0 && !quiet) play("right");
  }, [at.step, quiet]);
  return { steps, at, on: steps[at.step], done: ms >= end };
}
type Climbing = ReturnType<typeof useClimb>;

/** What a match said, and how many times. */
const Said = ({ on }: { on: NonNullable<Climbing["on"]> }) => (
  <>
    <span className={styles.climbText}>{on.said}</span> <b className={styles.times}>×{on.times}</b>
  </>
);

/** `you` is null on a TV. `final`: once the points are in, how many each player got right takes the place of what they gained. */
function Rows({ room, you, climb, final = false }: { room: RoomView; you: string | null; climb: Climbing; final?: boolean }) {
  const { steps, at } = climb;
  const over = final && climb.done;
  const on = over ? undefined : climb.on;
  const players = room.players
    .map((p) => ({ ...p, before: p.score - steps.reduce((sum, s) => sum + (s.gains.get(p.id) ?? 0), 0) }))
    .sort((a, b) => b.score - a.score || b.before - a.before)
    .map((p) => ({ ...p, now: p.before + at.settled(p.id) }));
  // The rows are in their final order in the page (as a screen reader has them), and slide there from where they were.
  const ranked = [...players].sort((a, b) => b.now - a.now);

  return (
    <ol className={`${styles.climb} ${final ? styles.climbFinal : ""}`}>
      {players.map((p, i) => {
        const gain = at.gain(p.id);
        const pts = <span className={styles.pts}>{p.before + at.points(p.id)}</span>;
        return (
          <li
            key={p.id}
            className={`${on?.gains.has(p.id) ? styles.climbing : ""} ${p.id === you ? styles.you : ""}`}
            style={{ transform: `translateY(${(ranked.indexOf(p) - i) * 100}%)` }}
          >
            <span className={styles.place}>{ranked.findIndex((o) => o.now === p.now) + 1}</span>
            {/* A bee, as the rows change places. */}
            <Dot player={p} bee={at.settled(p.id) > 0} />
            <span className={styles.climbName}>{p.name}</span>
            {over ? <small>{rightLine(room, p)}</small> : <span className={styles.gain}>{gain > 0 && `+${gain}`}</span>}
            {final ? (
              <ReadyScore check={room.ready} id={p.id}>
                {pts}
              </ReadyScore>
            ) : (
              pts
            )}
          </li>
        );
      })}
    </ol>
  );
}

/** `you` is null on a TV. */
export function Climb({ room, you }: { room: RoomView; you: string | null }) {
  const climb = useClimb(room);
  const { steps, at, on } = climb;
  return (
    <>
      {/* (Unique goes up all at once, with nothing to say.) */}
      {(!steps.length || steps[0]!.said) && (
        <p className={styles.climbSaid}>
          {on?.said ? (
            <span key={at.step}>
              <Said on={on} />
            </span>
          ) : (
            !steps.length && <span>Nobody scored.</span>
          )}
        </p>
      )}
      <Rows room={room} you={you} climb={climb} />
    </>
  );
}

/** Whether the room went from a reveal to where it is: the final standings then have its points to add. (Not after a reload.) */
export function useAfterReveal(room: RoomView | null): boolean {
  const [after, setAfter] = useState(false);
  const revealing = room?.phase === "reveal";
  if (room && room.phase !== "over" && after !== revealing) setAfter(revealing);
  return after;
}

/**
 * The end of the game: the last round's points go up, with each match in the title's place, and only then who won.
 * `you` is null on a TV.
 */
export function useFinal(room: RoomView, you: string | null, plays: boolean) {
  const quiet = !!you && room.screens > 0;
  const climb = useClimb(room, plays, quiet);
  const { at, on, done } = climb;
  useEffect(() => {
    if (done && plays && !quiet) play("winner");
  }, [done, plays, quiet]);
  const ranked = [...room.players].sort((a, b) => b.score - a.score);
  const top = ranked[0];
  const tie = ranked.length > 1 && ranked[1]!.score === top?.score;
  const winner = !top || top.score <= 0 ? "Game over!" : tie ? "It's a tie! 🎉" : `${top.id === you ? "You win" : `${top.name} wins`}! 🎉`;
  return {
    title: done ? (
      winner
    ) : on?.said ? (
      <span key={at.step} className={styles.finalSaid}>
        <Said on={on} />
      </span>
    ) : (
      "Final scores"
    ),
    rows: <Rows room={room} you={you} climb={climb} final />,
  };
}

/** The standings after a round, on a phone or computer. With a TV, they go up there. */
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
        {room.screens > 0 ? <WatchTv /> : <Climb room={room} you={you} />}
      </section>
      <NextBar room={room} isHost={isHost} send={send} pending={pending}>
        Next round
      </NextBar>
    </>
  );
}
