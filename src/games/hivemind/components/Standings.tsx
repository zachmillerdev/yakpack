// The scores, and the end of the game.
import type { RoomView } from "../protocol";
import { ReadyBar, ReadyScore } from "../../../lib/rooms/Ready";
import ui from "../../../lib/ui/ui.module.css";
import styles from "../Hivemind.module.css";
import { Dot, rightLine, type Send } from "./roomParts";

export function Standings({ room, you, title }: { room: RoomView; you: string; title?: string }) {
  const ranked = [...room.players].sort((a, b) => b.score - a.score);
  let place = 0;
  return (
    <section className={ui.panel}>
      {title && <span className={ui.label}>{title}</span>}
      <ol className={styles.standings}>
        {ranked.map((p, i) => {
          if (i === 0 || p.score !== ranked[i - 1].score) place = i;
          return (
            <li key={p.id}>
              <span className={styles.place}>{place + 1}</span>
              <Dot player={p} />
              <span>
                {p.name}
                {p.id === you && " (you)"}
                {room.phase === "over" && <small>{rightLine(room, p)}</small>}
              </span>
              <ReadyScore check={room.ready} id={p.id}>
                <span className={styles.pts}>{p.score}</span>
              </ReadyScore>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

export function Over({ room, you, send }: { room: RoomView; you: string; send: Send }) {
  const ranked = [...room.players].sort((a, b) => b.score - a.score);
  const top = ranked[0];
  const tie = ranked.length > 1 && ranked[1].score === top?.score;
  return (
    <>
      <section className={`${ui.panel} ${styles.center}`}>
        <h2 className={styles.winner}>
          {!top || top.score <= 0 ? "Game over!" : tie ? "It's a tie! 🎉" : `${top.id === you ? "You win" : `${top.name} wins`}! 🎉`}
        </h2>
        <ReadyBar className={styles.startRow} center room={room} you={you} send={send} again />
      </section>
      <Standings room={room} you={you} />
    </>
  );
}
