// The game is over: the final standings.
import type { RoomView } from "../protocol";
import { useTap } from "../../../lib/useTap";
import Medal, { medalPlaces } from "../../../lib/ui/Medal";
import ui from "../../../lib/ui/ui.module.css";
import styles from "./Slice.module.css";
import { dot, type Send } from "./roomParts";

export function Final({ room, you, isHost, send }: { room: RoomView; you: string; isHost: boolean; send: Send }) {
  const sorted = [...room.players].sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
  const top = sorted[0]?.score ?? 0;
  const winners = sorted.filter((p) => p.score === top);
  const ranked = sorted.length > 1;
  const places = medalPlaces(sorted.map((p) => p.score));
  const youWon = winners.some((w) => w.id === you);
  // Play again starts another game straight away, with the same settings; Change settings goes back to the lobby.
  const playAgain = useTap(() => send({ type: "start" }));
  const changeSettings = useTap(() => send({ type: "playAgain" }));

  return (
    <section className={ui.panel}>
      <h2 className={styles.categoryTitle}>
        {!ranked ? "Game over" : winners.length > 1 ? "It's a tie!" : youWon ? "You won!" : `${winners[0].name} wins!`}
      </h2>
      <ol className={styles.players}>
        {sorted.map((p, i) => (
          <li key={p.id} className={`${styles.player} ${p.id === you ? styles.you : ""}`}>
            <span className={styles.medalSlot}>
              {ranked && places[i] ? (
                <Medal place={places[i]!} size={30} />
              ) : (
                <span className={ui.digits}>{1 + sorted.filter((o) => o.score > p.score).length}</span>
              )}
            </span>
            {dot(p)}
            <span className={styles.playerName}>{p.name}</span>
            <span className={`${styles.total} ${ui.digits}`}>{p.score}</span>
          </li>
        ))}
      </ol>
      <div className={`${ui.row} ${styles.finalActions}`}>
        {isHost ? (
          <>
            <button className={`${ui.btn} ${ui.primary}`} type="button" {...playAgain}>
              Play again
            </button>
            <button className={ui.btn} type="button" {...changeSettings}>
              Change settings
            </button>
          </>
        ) : (
          <span className={ui.muted}>The host can start another game.</span>
        )}
      </div>
    </section>
  );
}
