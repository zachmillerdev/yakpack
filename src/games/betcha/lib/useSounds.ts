// Betcha's sound effects. The room's sounds (a face-off starting, a bid, "Prove it!", the result) play on the TV when
// there is one, or on every phone without one. Your own sounds (your turn, an answer that doesn't count) always play
// on your phone.
import { useEffect, useRef } from "react";
import { play, prepare } from "../../../lib/sound";
import { serverNow } from "../../../lib/rooms/clock";
import type { RoomView } from "../protocol";
import { ENDING_MS } from "../settings";

export function useBetchaSounds(room: RoomView | null, you: string | null, tv = false): void {
  const last = useRef<RoomView | null>(null);
  useEffect(() => {
    prepare([
      "start",
      "lockIn",
      "flagUp",
      "kickOff",
      "right",
      "provedIt",
      "heartbreak",
      "gameOver",
      "yourTurn",
      "timesUp",
      "tick",
      "tickLast",
    ]);
  }, []);
  useEffect(() => {
    const was = last.current;
    last.current = room;
    if (!room || !was) return;
    const fo = room.faceoff;
    const before = was.faceoff;
    const same = !!fo && !!before && fo.index === before.index;
    // Yours, on your phone: it's your turn to bid.
    if (!tv && fo?.turn === you && room.phase === "bidding" && (before?.turn !== you || was.phase !== "bidding")) play("yourTurn");
    const loud = tv || room.screens === 0;
    if (!loud || !fo) return;
    if (room.phase === "over" && was.phase !== "over") return play("gameOver");
    if (room.phase === "intro" && (was.phase !== "intro" || !same)) return play("start");
    if (!same) return;
    if (fo.bid && fo.bid.n !== before.bid?.n) play("lockIn");
    if (fo.caller && !before.caller) play("flagUp");
    if (fo.named.length > before.named.length && room.phase === "naming") play("right");
    if (room.phase === "result" && was.phase !== "result") {
      // With the stamp: it comes on once the "Time's up!" card is done (right away after judging, which is longer).
      const sound = fo.result?.made ? "provedIt" : "heartbreak";
      const wait = (fo.endedAt ?? 0) + ENDING_MS - serverNow();
      if (wait > 0) setTimeout(() => play(sound), wait);
      else play(sound);
    } else if (room.phase === "judging" && was.phase !== "judging") play("timesUp");
  }, [room, you, tv]);
}

/** "Go!": once, when the 3-2-1 ends (`started` turns true). */
export function useGoSound(started: boolean, loud: boolean): void {
  const was = useRef(started);
  useEffect(() => {
    if (started && !was.current && loud) play("kickOff");
    was.current = started;
  }, [started, loud]);
}
