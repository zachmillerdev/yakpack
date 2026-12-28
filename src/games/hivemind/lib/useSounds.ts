// Hivemind's sound effects. The room's (a round starting, the end of the game) play on the TV when there is one, or on
// every phone without one. Whether you scored is always on your phone.
import { useEffect, useRef } from "react";
import { play, prepare } from "../../../lib/sound";
import type { RoomView } from "../protocol";
import { pointsOf } from "../rules";

export function useHivemindSounds(room: RoomView | null, you: string | null): void {
  const last = useRef<RoomView | null>(null);
  useEffect(() => prepare(["start", "lockIn", "right", "notWord", "timesUp", "winner", "tick", "tickLast"]), []);
  useEffect(() => {
    const was = last.current;
    last.current = room;
    if (!room || !was || (room.phase === was.phase && room.index === was.index)) return;
    const loud = !you || room.screens === 0;
    if (room.phase === "round" && loud) play("start");
    else if (room.phase === "over" && loud) play("winner");
    else if (room.phase === "reveal") {
      if (!you) play("timesUp");
      else play(pointsOf(room.answers, you, room.settings.mode) ? "right" : "notWord");
    }
  }, [room, you]);
}
