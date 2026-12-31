// A round's reveal in a Her name room: everyone's flower grows by what they scored, then the host moves on. It's the
// answers and the standings in one.
import { useEffect, useState } from "react";
import type { RoomView } from "../protocol";
import { getCategory, promptOf } from "../categories";
import { revealMs, useReveal } from "../lib/reveal";
import { isPending } from "../../../lib/rooms/predict";
import NextBar from "../../../lib/rooms/NextBar";
import { TvIcon } from "../../../lib/rooms/tv/TvCard";
import RoomGarden from "./RoomGarden";
import ui from "../../../lib/ui/ui.module.css";
import styles from "../HerName.module.css";
import r from "./Room.module.css";
import { useWide, type Pending, type Send } from "./roomParts";

/** How long the host waits past the TV's reveal for it to say it's done, before Next comes on anyway. */
const TV_LATE_MS = 5_000;

/** With a TV: false until the TV has finished its reveal (or should have, a while ago: it's gone, say). */
function useTvDone(room: RoomView): boolean {
  const tv = room.screens > 0;
  const [late, setLate] = useState(false);
  const [ms] = useState(() => revealMs(room.answers));
  useEffect(() => {
    if (!tv) return;
    const id = setTimeout(() => setLate(true), ms + TV_LATE_MS);
    return () => clearTimeout(id);
  }, [tv, ms]);
  return room.revealDone || late;
}

interface Props {
  room: RoomView;
  you: string;
  isHost: boolean;
  send: Send;
  pending: Pending;
}

export function RoomReveal({ room, you, isHost, send, pending }: Props) {
  const tv = room.screens > 0;
  const tvDone = useTvDone(room);
  const wide = useWide();
  // Without a TV, each phone plays the reveal (and its sounds); with one, phones wait for it.
  const { grown, moved } = useReveal(room.answers, !tv);
  const category = room.category ? getCategory(room.category) : undefined;
  return (
    <>
      <section className={ui.panel}>
        <h2 className={`${styles.prompt} ${styles.center}`}>{category && promptOf(category).title}</h2>
        {tv ? (
          <p className={r.watchTv}>
            <TvIcon />
            Watch the TV
          </p>
        ) : (
          <RoomGarden players={room.players} you={you} bed={wide} answers={room.answers} grown={grown} moved={moved} />
        )}
      </section>
      <div className={r.next}>
        {(tv ? tvDone : moved) && (
          <NextBar room={room} isHost={isHost} busy={isPending(pending, "next")} onNext={() => send({ type: "next" })}>
            {room.index + 1 < room.count ? "Next round" : "See the winner"}
          </NextBar>
        )}
      </div>
    </>
  );
}
