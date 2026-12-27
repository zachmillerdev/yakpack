// A category is over: every answer, and what everyone scored.
import { useEffect, useState } from "react";
import type { RoomView } from "../protocol";
import Disputes from "../../../lib/ui/Disputes";
import { useTap } from "../../../lib/useTap";
import Pie, { AnswerList } from "./Pie";
import VoteButtons from "./VoteButtons";
import ui from "../../../lib/ui/ui.module.css";
import styles from "./Slice.module.css";
import { TvIcon } from "../../../lib/rooms/tv/TvCard";
import { ActionBar, dot, type Send } from "./roomParts";

export function Reveal({ room, you, isHost, send }: { room: RoomView; you: string; isHost: boolean; send: Send }) {
  const category = room.category!;
  const last = room.round + 1 >= room.totalRounds;
  const host = room.players.find((p) => p.isHost);
  const nobody = category.answers.filter((a) => !a.foundBy).length;
  // After tapping, spin until the next category arrives; let the host try again if nothing comes back.
  const [moving, setMoving] = useState(false);
  useEffect(() => {
    if (!moving) return;
    const t = setTimeout(() => setMoving(false), 5000);
    return () => clearTimeout(t);
  }, [moving]);
  const nextTap = useTap(() => {
    if (moving) return;
    setMoving(true);
    send({ type: "next" });
  });
  const nextButton = (
    <button className={`${ui.btn} ${ui.primary} ${ui.busyBtn}`} type="button" disabled={moving} aria-busy={moving} {...nextTap}>
      {moving && <span className={ui.spinner} aria-hidden="true" />}
      {last ? (room.daily ? "See your results" : "See final results") : "Next category"}
    </button>
  );
  const ranked = [...room.players].sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
  // With a TV showing the room, it has the whole pie and the scoreboard: here, just how you did.
  const tv = room.screens > 0;
  // What you typed that didn't count. (A pick from a list can't be a right answer we didn't recognize.)
  const rejected = category.list
    ? []
    : room.log.filter((e) => e.playerId === you && e.result === "wrong").map((e) => ({ guess: e.label, categoryId: category.id }));

  return (
    <>
      <section className={ui.panel}>
        <div className={styles.meta}>
          <span aria-label={`Category ${room.round + 1} of ${room.totalRounds}, done`}>
            <span className={styles.wideOnly}>Category </span>
            <span className={ui.digits}>{room.round + 1}</span>
            <span className={styles.wideOnly}> of </span>
            <span className={styles.narrowOnly}>/</span>
            {room.totalRounds} · Done
          </span>
        </div>
        <div className={`${styles.over} ${nobody === 0 ? styles.overAll : ""}`} role="status">
          <p className={styles.overTitle}>{nobody === 0 ? "Every slice found!" : "Category over"}</p>
          {nobody > 0 && (
            <p className={styles.overWhy}>
              {room.daily
                ? "You're out of hearts."
                : room.order.some((id) => (room.lives[id] ?? 0) > 0)
                  ? "Time's up."
                  : "Everyone's out of lives."}
            </p>
          )}
        </div>
        <div className={styles.titleRow}>
          <h2 className={styles.categoryTitle}>{category.title}</h2>
          <VoteButtons categoryId={category.id} />
        </div>
        {tv ? (
          <p className={styles.onTv}>
            <TvIcon /> The whole pie's on the TV
          </p>
        ) : (
          <>
            <div className={styles.pieGrid}>
              <Pie answers={category.answers} remaining={0} players={room.players} revealed />
              <AnswerList answers={category.answers} remaining={0} players={room.players} revealed />
            </div>
            <p className={styles.source}>
              {category.measure} · Source:{" "}
              <a href={category.source.url} target="_blank" rel="noreferrer">
                {category.source.label}
              </a>
            </p>
          </>
        )}
        <Disputes game="slice" rejected={rejected} className={styles.disputes} />
        <div className={ui.row}>
          {isHost ? (
            <span className={ui.desktopAction}>{nextButton}</span>
          ) : (
            <span className={ui.muted}>Waiting for {host?.name ?? "the host"} to continue…</span>
          )}
        </div>
      </section>

      {room.daily || tv ? (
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
      ) : (
        <section className={ui.panel}>
          <div className={styles.boardHead}>
            <h3 className={styles.panelLabel}>Scoreboard</h3>
            <span className={styles.panelLabel}>Points</span>
          </div>
          <ol className={styles.players}>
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
      )}
      {isHost && <ActionBar>{nextButton}</ActionBar>}
    </>
  );
}
