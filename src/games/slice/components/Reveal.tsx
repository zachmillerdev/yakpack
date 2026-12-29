// A category is over: every answer, then what everyone's scored, on a screen each.
import type { RoomView } from "../protocol";
import { isPending } from "../../../lib/rooms/predict";
import NextBar from "../../../lib/rooms/NextBar";
import Pie, { AnswerList } from "./Pie";
import VoteButtons from "./VoteButtons";
import ui from "../../../lib/ui/ui.module.css";
import styles from "./Slice.module.css";
import { TvIcon } from "../../../lib/rooms/tv/TvCard";
import { dot, type Pending, type Send } from "./roomParts";

interface Props {
  room: RoomView;
  you: string;
  isHost: boolean;
  send: Send;
  pending: Pending;
}

export function Reveal({ room, you, isHost, send, pending }: Props) {
  const last = room.round + 1 >= room.totalRounds;
  // With a TV showing the room, it has the whole pie and the scoreboard: here, just how you did.
  const tv = room.screens > 0;
  const standings = room.standings === "on" && !tv;
  return (
    <>
      {standings ? <Standings room={room} you={you} /> : <Answers room={room} tv={tv} />}
      {(room.daily || tv) && (
        <section className={ui.panel}>
          <p className={styles.dailyReveal}>
            <span>
              <span className={ui.digits}>+{room.roundPoints[you] ?? 0}</span> this category
            </span>
            <span>
              <span className={ui.digits}>{room.players.find((p) => p.id === you)?.score ?? 0}</span> total
            </span>
          </p>
        </section>
      )}
      <NextBar key={String(standings)} room={room} isHost={isHost} busy={isPending(pending, "next")} onNext={() => send({ type: "next" })}>
        {room.standings === "next" && !tv
          ? "See standings"
          : last
            ? room.daily
              ? "See your results"
              : "See final results"
            : "Next category"}
      </NextBar>
    </>
  );
}

function Standings({ room, you }: Pick<Props, "room" | "you">) {
  const ranked = [...room.players].sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
  return (
    <section className={ui.panel}>
      <div className={styles.meta}>
        <span>
          After category <span className={ui.digits}>{room.round + 1}</span> of {room.totalRounds}
        </span>
      </div>
      <h2 className={styles.categoryTitle}>Standings</h2>
      <ol className={`${styles.players} ${styles.roundBoard}`}>
        {ranked.map((p) => (
          <li key={p.id} className={`${styles.player} ${p.id === you ? styles.you : ""}`}>
            <span className={styles.rank}>{1 + ranked.filter((o) => o.score > p.score).length}</span>
            {dot(p)}
            <span className={styles.playerName}>{p.name}</span>
            <span className={styles.roundPts}>{room.roundPoints[p.id] ? `+${room.roundPoints[p.id]}` : ""}</span>
            <span className={`${styles.total} ${ui.digits}`}>{p.score}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

function Answers({ room, tv }: { room: RoomView; tv: boolean }) {
  const category = room.category!;
  const nobody = category.answers.filter((a) => !a.foundBy).length;
  return (
    <section className={`${ui.panel} ${tv ? "" : styles.fitScreen} ${room.daily ? styles.withTotals : ""}`}>
      <div className={styles.meta}>
        <span aria-label={`Category ${room.round + 1} of ${room.totalRounds}, done`}>
          <span className={styles.wideOnly}>Category </span>
          <span className={ui.digits}>{room.round + 1}</span>
          <span className={styles.wideOnly}> of </span>
          <span className={styles.narrowOnly}>/</span>
          {room.totalRounds}
        </span>
      </div>
      <div className={styles.titleRow}>
        <h2 className={styles.categoryTitle}>{category.title}</h2>
        <VoteButtons categoryId={category.id} />
      </div>
      <p className={`${styles.ended} ${nobody === 0 ? styles.endedAll : ""}`} role="status">
        {nobody === 0
          ? "Every slice found!"
          : room.daily
            ? "You're out of hearts."
            : room.order.some((id) => (room.lives[id] ?? 0) > 0)
              ? "Time's up."
              : "Everyone's out of hearts."}
      </p>
      {tv ? (
        <p className={styles.onTv}>
          <TvIcon /> The whole pie's on the TV
        </p>
      ) : (
        <>
          <div className={`${styles.pieGrid} ${styles.pieGridOver}`}>
            <div className={styles.pieRoom}>
              <Pie answers={category.answers} remaining={0} players={room.players} revealed />
            </div>
            <AnswerList answers={category.answers} remaining={0} players={room.players} revealed fit />
          </div>
          <p className={styles.source}>
            {category.measure && `${category.measure} · `}Source:{" "}
            <a href={category.source.url} target="_blank" rel="noreferrer">
              {category.source.label}
            </a>
          </p>
        </>
      )}
    </section>
  );
}
