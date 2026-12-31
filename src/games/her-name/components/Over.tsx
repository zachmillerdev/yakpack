// The end of a game in a Her name room: the winner, the final points and the best answers.
import { Link } from "react-router";
import type { PublicPlayer, RoomView } from "../protocol";
import { getCategory, promptOf } from "../categories";
import { TIERS, tierOfPoints } from "../settings";
import { placeOf } from "../lib/reveal";
import { ReadyBar, ReadyMark } from "../../../lib/rooms/Ready";
import ui from "../../../lib/ui/ui.module.css";
import styles from "../HerName.module.css";
import r from "./Room.module.css";
import { Dot, type Send } from "./roomParts";

/** "Ann", "You & Ann". */
const namesOf = (players: PublicPlayer[], you: string) => players.map((p) => (p.id === you ? "You" : p.name)).join(" & ");

/** "You 🏆", "Ann 🏆", or every name in a tie. */
export function winnerLine(room: RoomView, you: string): string {
  const winners = room.players.filter((p) => p.score > 0 && placeOf(room.players, p) === 1);
  if (!winners.length) return "Nobody 🏆";
  return `${namesOf(winners, you)} 🏆`;
}

export function FinalPoints({ room, you }: { room: RoomView; you: string }) {
  return (
    <section className={ui.panel}>
      <span className={styles.kicker}>Final points</span>
      <ol className={r.final}>
        {[...room.players]
          .sort((a, b) => b.score - a.score)
          .map((p) => (
            <li key={p.id} className={p.id === you ? r.you : ""}>
              <span>{placeOf(room.players, p)}</span>
              <Dot player={p} />
              <span className={r.finalName}>{p.id === you ? "You" : p.name}</span>
              <ReadyMark check={room.ready} id={p.id} />
              <b className={r.total}>{p.score}</b>
            </li>
          ))}
      </ol>
    </section>
  );
}

/** The game's best answers, on name tags, with who named her and for which category. */
export function BestAnswers({ room, you }: { room: RoomView; you: string }) {
  if (!room.best.length) return null;
  return (
    <section className={ui.panel}>
      <span className={styles.kicker}>Best answers</span>
      <ul className={r.best}>
        {room.best.map((a) => {
          const tier = tierOfPoints(a.points) ?? 0;
          const category = getCategory(a.category);
          return (
            <li key={`${a.woman} ${a.category}`}>
              <span className={`${r.tag} ${r[`t${tier}`]}`}>
                <b>{a.name}</b>
                <span className={styles.heart} aria-hidden="true">
                  {TIERS[tier].heart}
                </span>
                <em>+{a.points}</em>
              </span>
              <span className={r.bestWho}>
                {namesOf(
                  room.players.filter((p) => a.playerIds.includes(p.id)),
                  you,
                )}
              </span>
              <small>{category && promptOf(category).title}</small>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function Over({ room, you, send }: { room: RoomView; you: string; send: Send }) {
  return (
    <>
      <section className={`${ui.panel} ${styles.center}`}>
        <span className={styles.kicker}>Winner</span>
        <h2 className={`${styles.herName} ${r.locked}`}>{winnerLine(room, you)}</h2>
      </section>
      <FinalPoints room={room} you={you} />
      <ReadyBar center room={room} you={you} send={send} again />
      <BestAnswers room={room} you={you} />
      {room.gameId && (
        <Link className={r.results} to={`/her-name/results/${room.gameId}`} state={{ room: room.code }}>
          Every round and answer →
        </Link>
      )}
    </>
  );
}
