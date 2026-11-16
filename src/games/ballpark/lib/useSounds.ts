// Ballpark's sound effects: watches the room and plays a sound for each thing that happens (src/lib/sound.ts).
import { useEffect, useRef } from "react";
import { play } from "../../../lib/sound";
import type { RoomView } from "../protocol";

export function useBallparkSounds(room: RoomView | null, you: string | null): void {
  const previous = useRef<RoomView | null>(null);
  useEffect(() => {
    const before = previous.current;
    previous.current = room;
    // Nothing on the first look at a room (joining, or coming back): only changes make a sound.
    if (!room || !you || !before || before === room) return;

    if (room.phase === "lobby") {
      if (before.phase === "lobby" && room.players.length > before.players.length) play("join");
    } else if (room.phase === "question") {
      if (before.phase === "lobby") play("start");
      else if (before.phase === "reveal") play("next");
      else if (room.round === before.round && (room.yourGuess ?? room.yourPick) != null && (before.yourGuess ?? before.yourPick) == null)
        play("lockIn");
    } else if (room.phase === "reveal") {
      if (before.phase !== "question") return;
      // How you did. 100 points is a home run: the celebration plays its own sound (Celebration.tsx).
      const mine = room.reveal?.results.find((r) => r.playerId === you);
      if (!mine) return;
      if (mine.guess == null && mine.pick == null) play("timesUp");
      else if (mine.points >= 100) return;
      else play(mine.points >= 80 ? "close" : mine.points >= 40 ? "okay" : "wayOff");
    } else if (room.phase === "finished" && before.phase !== "finished") {
      // The chord lands as your medal does.
      const top = Math.max(...room.players.map((p) => p.score));
      play(room.players.find((p) => p.id === you)?.score === top ? "winner" : "gameOver");
    }
  }, [room, you]);
}

/** While the timer is red and you haven't answered: a tick each second, and a double tick for the last one. */
export function useTicks(secondsLeft: number | null, active: boolean): void {
  useEffect(() => {
    if (!active || secondsLeft == null || secondsLeft <= 0) return;
    play(secondsLeft === 1 ? "tickLast" : "tick");
  }, [secondsLeft, active]);
}
