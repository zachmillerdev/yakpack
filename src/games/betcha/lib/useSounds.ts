// Betcha's sound effects. The room's sounds (a face-off starting, a bid, "Prove it!", the result) play on the TV when
// there is one, or on every phone without one. Your own sounds always play on your phone: your turn, and while you're
// proving it, each answer (quieter when the TV has it too), one that doesn't count, and the judge's rulings.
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
      "notWord",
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
    // A new answer: a knock for one waiting on the judge ("?"), a ding for one that's sure to count.
    const answered = same && fo.named.length > before.named.length && room.phase === "naming";
    const answerSound = answered && fo.marks[fo.named.length - 1] === null ? "lockIn" : "right";
    if (!tv && same && fo.namer === you) {
      // Yours, on your phone, while you prove it: each answer (quieter when the TV has it too), and the judge's rulings,
      // a ding when one counts and a buzz when one's ruled out.
      if (answered && !loud) play(answerSound, { volume: 0.4 });
      const ruled = fo.marks.filter((m, i) => m !== null && before.marks[i] === null);
      if (ruled.includes(false)) play("notWord");
      else if (ruled.length) play("right");
    }
    if (!loud || !fo) return;
    if (room.phase === "over" && was.phase !== "over") return play("gameOver");
    if (room.phase === "intro" && (was.phase !== "intro" || !same)) return play("start");
    if (!same) return;
    if (fo.bid && fo.bid.n !== before.bid?.n) play("lockIn");
    if (fo.caller && !before.caller) play("flagUp");
    if (answered) play(answerSound);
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

/** Your answer didn't count (already named, or not on the list): a buzz, on your phone. */
export function useMissSound(notice: { at: number; miss?: boolean } | null): void {
  const at = notice?.miss ? notice.at : null;
  useEffect(() => {
    if (at != null) play("notWord");
  }, [at]);
}
