// Slice's sound effects: watches the room and plays a sound for each thing that happens (src/lib/sound.ts).
import { useEffect, useRef } from "react";
import { play, rightLength } from "../../../lib/sound";
import type { RoomView } from "../protocol";

/** Things that happen to other players are quieter than your own, so a room full of phones isn't a chorus. */
const OTHERS_VOLUME = 0.5;

export function useSliceSounds(room: RoomView | null, you: string | null): void {
  const previous = useRef<RoomView | null>(null);
  useEffect(() => {
    const before = previous.current;
    previous.current = room;
    // Nothing on the first look at a room (joining, or coming back): only changes make a sound.
    if (!room || !you || !before || before === room) return;

    if (room.phase === "lobby") {
      if (before.phase === "lobby" && room.players.length > before.players.length) play("join");
      return;
    }
    if (room.phase === "finished") {
      if (before.phase !== "finished") {
        const top = Math.max(...room.players.map((p) => p.score));
        play(room.players.find((p) => p.id === you)?.score === top ? "winner" : "gameOver");
      }
      return;
    }

    // How long the sounds so far run, so the next one follows instead of landing on top.
    let after = 0;
    if (room.phase === "turns" && before.phase === "lobby") {
      play("start");
      after = 0.5;
    } else if (room.phase === "turns" && before.phase === "reveal") {
      play("next");
      after = 0.35;
    } else if (room.skipped && room.skipped !== before.skipped) {
      play("skip");
      after = 0.35;
    }

    // A guess (or a turn timing out). It arrives with the turn passing on, or with the category ending.
    const sameCategory = room.round === before.round && before.phase === "turns" && !after;
    if (sameCategory && room.log.length > before.log.length) {
      const entry = room.log[room.log.length - 1];
      const volume = entry.playerId === you ? 1 : OTHERS_VOLUME;
      if (entry.result === "right") {
        play("right", { points: entry.points, volume });
        after = rightLength(entry.points);
      } else {
        // The big heart breaks on everyone's screen: its sound goes with it.
        const out = (room.lives[entry.playerId] ?? 0) === 0;
        play(out ? "out" : "heartbreak", { volume });
        after = out ? 1.1 : 0.6;
      }
    }

    if (room.phase === "reveal" && before.phase === "turns") {
      // Timed with the banner at the top of the finished category (see .over in Slice.module.css).
      const allFound = !!room.category?.answers.every((a) => a.foundBy);
      play(allFound ? "allFound" : "roundOver", { delay: allFound ? Math.max(after, 0.45) : Math.max(after, 1) });
    } else if (room.phase === "turns" && room.turn === you && (before.turn !== you || before.phase !== "turns")) {
      play("yourTurn", { delay: after });
    }
  }, [room, you]);
}

/** While the timer is red on your own turn: a tick each second, and a double tick for the last one. */
export function useTicks(secondsLeft: number | null, active: boolean): void {
  useEffect(() => {
    if (!active || secondsLeft == null || secondsLeft <= 0) return;
    play(secondsLeft === 1 ? "tickLast" : "tick");
  }, [secondsLeft, active]);
}
