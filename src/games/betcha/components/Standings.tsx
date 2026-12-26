// The scores, and the end of the game.
import type { RoomView } from "../protocol";
import { MIN_PLAYERS } from "../settings";
import { statsLine } from "../lib/text";
import ui from "../../../lib/ui/ui.module.css";
import styles from "../Betcha.module.css";
import { Dot, type Send } from "./roomParts";

export function Standings({ room, you, title }: { room: RoomView; you: string; title?: string }) {
  const ranked = [...room.players].sort((a, b) => b.score - a.score);
  let place = 0;
  return (
    <section className={ui.panel}>
      {title && <span className={styles.kicker}>{title}</span>}
      <ol className={styles.standings}>
        {ranked.map((p, i) => {
          if (i === 0 || p.score !== ranked[i - 1].score) place = i;
          return (
            <li key={p.id} style={{ animationDelay: `${0.15 + i * 0.1}s` }}>
              <span className={styles.place}>{place + 1}</span>
              <Dot player={p} />
              <span>
                {p.name}
                {p.id === you && " (you)"}
                <small>{statsLine(p)}</small>
              </span>
              <span className={styles.pts}>{p.score}</span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

export function Over({ room, you, isHost, send }: { room: RoomView; you: string; isHost: boolean; send: Send }) {
  const ranked = [...room.players].sort((a, b) => b.score - a.score);
  const top = ranked[0];
  const tie = ranked.length > 1 && ranked[1].score === top?.score;
  const host = room.players.find((p) => p.isHost);
  return (
    <>
      <section className={`${ui.panel} ${styles.center}`}>
        <h2 className={`${styles.category} ${styles.winner}`}>
          {!top || top.score <= 0 ? "Game over!" : tie ? "It's a tie! 🎉" : `${top.id === you ? "You win" : `${top.name} wins`}! 🎉`}
        </h2>
        <div className={`${styles.startRow} ${styles.centerRow}`}>
          {isHost ? (
            <>
              <button
                className={`${ui.btn} ${ui.primary}`}
                type="button"
                disabled={room.players.length < MIN_PLAYERS}
                onClick={() => send({ type: "playAgain" })}
              >
                Play again
              </button>
              <button className={ui.btn} type="button" onClick={() => send({ type: "lobby" })}>
                Change settings
              </button>
            </>
          ) : (
            <span className={ui.muted}>Waiting for {host?.name ?? "the host"} to start the next game…</span>
          )}
        </div>
      </section>
      <Standings room={room} you={you} />
    </>
  );
}
