// Slice's sound effects: watches the room and plays a sound for each thing that happens (src/lib/sound.ts).
import { useEffect, useRef } from "react";
import { play, rightLength } from "../../../lib/sound";
import type { RoomView } from "../protocol";

/** Things that happen to other players are quieter than your own, so a room full of phones isn't a chorus. */
const OTHERS_VOLUME = 0.5;

/**
 * `tv`: this is a TV showing the room (see Tv.tsx), which plays everything that happens, at full volume. While a TV is
 * showing the room, phones only play what happens to you: your turn, your guesses, and how you did at the end.
 */
export function useSliceSounds(room: RoomView | null, you: string | null, tv = false): void {
  const previous = useRef<RoomView | null>(null);
  useEffect(() => {
    const before = previous.current;
    previous.current = room;
    // Nothing on the first look at a room (joining, or coming back): only changes make a sound.
    if (!room || (!you && !tv) || !before || before === room) return;
    // Whether this screen plays what happens to the whole room (on phones, only with no TV to play it).
    const shared = tv || !room.screens;

    if (room.phase === "lobby") {
      if (shared && before.phase === "lobby" && room.players.length > before.players.length) play("join");
      return;
    }
    if (room.phase === "finished") {
      if (before.phase !== "finished") {
        const top = Math.max(...room.players.map((p) => p.score));
        play(tv || room.players.find((p) => p.id === you)?.score === top ? "winner" : "gameOver");
      }
      return;
    }

    // A new category (the game starting, the next one, or a skip) gets one sound, and no "your turn" chime on top.
    if (room.phase === "turns" && before.phase === "lobby") return shared ? play("start") : undefined;
    if (room.phase === "turns" && before.phase === "reveal") return shared ? play("next") : undefined;
    if (room.skipped && room.skipped !== before.skipped) return shared ? play("skip") : undefined;

    // A guess (or a turn timing out). It arrives with the turn passing on, or with the category ending.
    // `after`: how long its sound runs, so the next one follows instead of landing on top.
    let after = 0;
    if (room.round === before.round && before.phase === "turns" && room.log.length > before.log.length) {
      const entry = room.log[room.log.length - 1];
      const volume = entry.playerId === you || tv ? 1 : OTHERS_VOLUME;
      // Someone else's guess, with a TV showing the room: the TV plays it.
      if (entry.playerId === you || shared) {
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
    }

    if (room.phase === "reveal" && before.phase === "turns") {
      if (!shared) return;
      // Timed with the banner at the top of the finished category (see .over in Slice.module.css).
      const allFound = !!room.category?.answers.every((a) => a.foundBy);
      play(allFound ? "allFound" : "roundOver", { delay: allFound ? Math.max(after, 0.45) : Math.max(after, 1) });
    } else if (room.phase === "turns" && room.turn === you && (before.turn !== you || before.phase !== "turns")) {
      play("yourTurn", { delay: after });
    }
  }, [room, you, tv]);
}

/** While the timer is red on your own turn: a tick each second, and a double tick for the last one. */
export function useTicks(secondsLeft: number | null, active: boolean): void {
  useEffect(() => {
    if (!active || secondsLeft == null || secondsLeft <= 0) return;
    play(secondsLeft === 1 ? "tickLast" : "tick");
  }, [secondsLeft, active]);
}
