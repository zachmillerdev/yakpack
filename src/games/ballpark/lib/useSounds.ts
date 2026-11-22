// Ballpark's sound effects: watches the room and plays a sound for each thing that happens (src/lib/sound.ts).
import { useEffect, useRef } from "react";
import { play } from "../../../lib/sound";
import type { RoomView } from "../protocol";

/**
 * `tv`: this is a TV showing the room. With a TV, it plays the room's sounds (someone joining, a question starting, the
 * game ending), and phones only play what happens to you (locking in, your at-bat, how you finished).
 */
export function useBallparkSounds(room: RoomView | null, you: string | null, tv = false): void {
  const previous = useRef<RoomView | null>(null);
  useEffect(() => {
    const before = previous.current;
    previous.current = room;
    // Nothing on the first look at a room (joining, or coming back): only changes make a sound.
    if (!room || (!you && !tv) || !before || before === room) return;
    const shared = tv || !room.screens;

    if (room.phase === "lobby") {
      if (shared && before.phase === "lobby" && room.players.length > before.players.length) play("join");
    } else if (room.phase === "question") {
      if (before.phase === "lobby") {
        if (shared) play("start");
      } else if (before.phase === "reveal") {
        if (shared) play("next");
      } else if (
        !tv &&
        room.round === before.round &&
        (room.yourGuess ?? room.yourPick) != null &&
        (before.yourGuess ?? before.yourPick) == null
      )
        play("lockIn");
    } else if (room.phase === "reveal") {
      // How you did plays as your at-bat's ball lands (RevealPanel); on a TV, as the answer lights up (Tv.tsx).
      return;
    } else if (room.phase === "finished" && before.phase !== "finished") {
      // The chord lands as your medal does. A TV cheers the winner.
      const top = Math.max(...room.players.map((p) => p.score));
      play(tv || room.players.find((p) => p.id === you)?.score === top ? "winner" : "gameOver");
    }
  }, [room, you, tv]);
}

/** While the timer is red and you haven't answered: a tick each second, and a double tick for the last one. */
export function useTicks(secondsLeft: number | null, active: boolean): void {
  useEffect(() => {
    if (!active || secondsLeft == null || secondsLeft <= 0) return;
    play(secondsLeft === 1 ? "tickLast" : "tick");
  }, [secondsLeft, active]);
}
