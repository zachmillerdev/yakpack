// Slice on a TV (the /tv page): the room, big, for everyone to watch while their phones are the controllers. The TV
// isn't a player and can't do anything; it only shows. It plays the room's music and every sound the whole room
// shares, so phones only play what happens to you (useSounds.ts).
import type { MovedMessage } from "../../../lib/rooms/switch";
import { useEffect, type ReactNode } from "react";
import { prepare, type SoundName } from "../../../lib/sound";
import { type PublicPlayer, type RoomView } from "../protocol";
import { useNow, useRoomScreen } from "../lib/useRoom";
import { useCountdown, useSliceMusic, useSliceSounds, useTicks } from "../lib/useSounds";
import Countdown from "./Countdown";
import TimerBar, { LOW_TIME_SHARE } from "../../../lib/ui/TimerBar";
import Medal, { medalPlaces } from "../../../lib/ui/Medal";
import Reconnecting from "../../../lib/ui/Reconnecting";
import SoundToggle from "../../../lib/ui/SoundToggle";
import { TvConnecting, TvJoin, TvJoinQr, TvLeave, TvStage } from "../../../lib/rooms/tv/TvStage";
import Hearts, { HeartLossBurst } from "./Hearts";
import Pie, { AnswerList, MissChips } from "./Pie";
import { describe, dot, wrongGuesses } from "./roomParts";
import ui from "../../../lib/ui/ui.module.css";
import styles from "./Slice.module.css";
import tv from "./Tv.module.css";
import { ReadyMark, TvReady } from "../../../lib/rooms/Ready";
import HostCrown from "../../../lib/rooms/HostCrown";

interface Props {
  code: string;
  /** Back to entering a code: the room's gone (`no_room`), or the host disconnected this TV (`kicked`). */
  onExit: (reason?: "no_room" | "kicked") => void;
  /** The host switched the room to another game: show that game's room instead. */
  onMoved: (moved: MovedMessage) => void;
}

/** The sounds a TV plays, recorded as soon as it opens (a TV's browser is too slow to build them as they play). */
export const TV_SOUNDS: SoundName[] = [
  "join",
  "start",
  "tick",
  "tickLast",
  "right",
  "heartbreak",
  "out",
  "next",
  "skip",
  "allFound",
  "roundOver",
  "winner",
];

export default function SliceTv({ code, onExit, onMoved }: Props) {
  const { room, status, error, moved } = useRoomScreen(code);
  useEffect(() => prepare(TV_SOUNDS), []);
  useEffect(() => {
    if (moved) onMoved(moved);
  }, [moved, onMoved]);
  useSliceSounds(room, "", true);
  const count = useCountdown(room?.startsAt ?? null, true);
  // Music the whole time.
  useSliceMusic(room, count, true);
  useEffect(() => {
    if (error) onExit(error === "kicked" ? "kicked" : "no_room");
  }, [error, onExit]);

  if (!room) return <TvConnecting code={code} failed={status === "closed"} />;

  return (
    <>
      {status === "reconnecting" && <Reconnecting onLeave={() => onExit()} />}
      {(room.phase === "turns" || room.phase === "reveal") && (
        <HeartLossBurst key={room.round} lives={room.lives} players={room.players} you="" />
      )}
      <TvStage>
        <header className={tv.head}>
          <span className={tv.brand}>Slice</span>
          {room.phase === "turns" || room.phase === "reveal" ? (
            <span>
              Category <span className={ui.digits}>{room.round + 1}</span> of {room.totalRounds}
            </span>
          ) : (
            <span />
          )}
          <span className={tv.headRight}>
            {/* The lobby shows the code (and the QR code) big already. */}
            {room.phase !== "lobby" && <TvJoinQr game="slice" code={room.code} />}
            {room.phase !== "lobby" && (
              <span>
                Room <span className={`${ui.digits} ${ui.code}`}>{room.code}</span>
              </span>
            )}
            <SoundToggle />
            <TvLeave onLeave={() => onExit()} />
          </span>
        </header>
        {room.phase === "lobby" && <TvLobby room={room} />}
        {room.phase === "turns" && count > 0 && <Countdown category={room.category!} count={count} round={room.round} tv />}
        {room.phase === "turns" && count === 0 && <TvTurns room={room} />}
        {room.phase === "reveal" && <TvReveal room={room} />}
        {room.phase === "finished" && <TvFinal room={room} />}
      </TvStage>
    </>
  );
}

function TvLobby({ room }: { room: RoomView }) {
  const { timer, lives, mode, raceTimer } = room.settings;
  const time = mode === "race" ? `a race, ${raceTimer}s a category` : timer ? `${timer}s a turn` : "no time limit";
  const rounds = Math.min(room.settings.rounds, room.categoryCount);
  return (
    <div className={tv.lobby}>
      <TvJoin game="slice" code={room.code} />
      <ul className={tv.lobbyPlayers} aria-label="Players">
        {room.players.map((p) => (
          <li key={p.id} className={p.connected ? "" : styles.away}>
            {dot(p)}
            {p.name}
            {p.isHost && <HostCrown />}
            <ReadyMark check={room.ready} id={p.id} />
          </li>
        ))}
      </ul>
      <TvReady room={room} className={tv.lobbyFoot}>
        {rounds} categories · {lives} {lives === 1 ? "heart" : "hearts"} each · {time}
      </TvReady>
    </div>
  );
}

/** The category's title (and note), over a category in play or just finished. */
function Title({ room, children }: { room: RoomView; children?: ReactNode }) {
  const category = room.category!;
  return (
    <div className={tv.title}>
      {children}
      <h2 className={styles.categoryTitle}>{category.title}</h2>
      {category.note && <p className={styles.note}>{category.note}</p>}
    </div>
  );
}

function TvTurns({ room }: { room: RoomView }) {
  const category = room.category!;
  // A race has one clock for the whole category, and no turns.
  const race = room.settings.mode === "race";
  const clockSeconds = race ? room.settings.raceTimer : room.settings.timer;
  const now = useNow(room.deadline != null);
  const secondsLeft = room.deadline ? Math.max(0, Math.ceil((room.deadline - now) / 1000)) : null;
  const timeLow = secondsLeft != null && secondsLeft <= Math.ceil(clockSeconds * LOW_TIME_SHARE);
  useTicks(secondsLeft, true);
  const byId = new Map(room.players.map((p) => [p.id, p]));
  const turnPlayer = room.turn ? byId.get(room.turn) : undefined;
  const last = room.log[room.log.length - 1];
  const justOut = last && last.result !== "right" && (room.lives[last.playerId] ?? 0) === 0;
  return (
    <>
      <Title room={room} />
      <div className={tv.turn}>
        {race ? (
          <p className={tv.turnName}>
            <strong>Race!</strong>
          </p>
        ) : (
          <p className={tv.turnName}>
            {dot(turnPlayer)}
            <span>
              <strong>{turnPlayer?.name ?? "Someone"}</strong> is guessing
            </span>
          </p>
        )}
        {room.deadline && clockSeconds ? (
          <div className={styles.clock}>
            <TimerBar deadline={room.deadline} totalSeconds={clockSeconds} />
            <span className={`${styles.clockSecs} ${timeLow ? styles.timerLow : ""}`}>
              <span className={ui.digits}>{secondsLeft}</span>s
            </span>
          </div>
        ) : null}
      </div>
      <div className={tv.play}>
        <div className={tv.pieBox}>
          <Pie answers={category.answers} remaining={category.remaining} players={room.players} />
          <div className={styles.toastSpot} aria-live="polite">
            {last ? (
              <p
                key={`${room.round}-${room.log.length}`}
                className={`${styles.toast} ${last.result === "right" ? styles.toastRight : styles.toastWrong}`}
              >
                {describe(last, byId.get(last.playerId)?.name ?? "Someone")}
                {justOut && <span className={styles.outNote}> · out</span>}
              </p>
            ) : room.skipped ? (
              <p key={`skip-${room.skipped}`} className={styles.toast}>
                New category
              </p>
            ) : null}
          </div>
        </div>
        <div className={tv.middle}>
          <AnswerList answers={category.answers} remaining={category.remaining} players={room.players} tv />
          {/* Newest first, and only as many as fit in two rows: with 8 players there can be 20 or more. */}
          <div className={tv.misses}>
            <MissChips misses={wrongGuesses(room.log).map((_, i, all) => all[all.length - 1 - i])} />
          </div>
        </div>
        <Scores room={room} players={inOrder(room)} />
      </div>
    </>
  );
}

function TvReveal({ room }: { room: RoomView }) {
  const category = room.category!;
  const host = room.players.find((p) => p.isHost);
  const nobody = category.answers.filter((a) => !a.foundBy).length;
  return (
    <>
      <Title room={room}>
        <div className={`${styles.over} ${nobody === 0 ? styles.overAll : ""} ${tv.over}`} role="status">
          <p className={styles.overTitle}>{nobody === 0 ? "Every slice found!" : "Category over"}</p>
        </div>
      </Title>
      <div className={tv.play}>
        {/* The source goes under the pie, where there's room, so the answers and "Waiting…" fit beside it. */}
        <div className={tv.side}>
          <div className={tv.pieBox}>
            <Pie answers={category.answers} remaining={0} players={room.players} revealed />
          </div>
          <p className={`${styles.source} ${tv.source}`}>
            {category.measure && `${category.measure} · `}Source: {category.source.label}
          </p>
        </div>
        <div className={tv.middle}>
          <AnswerList answers={category.answers} remaining={0} players={room.players} revealed tv />
          <p className={`${ui.muted} ${tv.waiting}`}>Waiting for {host?.name ?? "the host"}…</p>
        </div>
        <Scores room={room} players={ranked(room)} ranked />
      </div>
    </>
  );
}

function TvFinal({ room }: { room: RoomView }) {
  const sorted = ranked(room);
  const top = sorted[0]?.score ?? 0;
  const winners = sorted.filter((p) => p.score === top);
  const places = medalPlaces(sorted.map((p) => p.score));
  return (
    <div className={tv.final}>
      <h2 className={tv.winner}>{sorted.length < 2 ? "Game over" : winners.length > 1 ? "It's a tie!" : `${winners[0].name} wins!`}</h2>
      <ol className={styles.players}>
        {sorted.map((p, i) => (
          <li key={p.id} className={styles.player}>
            <span className={styles.medalSlot}>
              {places[i] ? (
                <Medal place={places[i]!} size={30} />
              ) : (
                <span className={ui.digits}>{1 + sorted.filter((o) => o.score > p.score).length}</span>
              )}
            </span>
            {dot(p)}
            <span className={styles.playerName}>{p.name}</span>
            <ReadyMark check={room.ready} id={p.id} />
            <span className={`${styles.total} ${ui.digits}`}>{p.score}</span>
          </li>
        ))}
      </ol>
      <TvReady room={room} className={ui.muted} />
    </div>
  );
}

/** Players in this category's turn order. */
function inOrder(room: RoomView): PublicPlayer[] {
  const byId = new Map(room.players.map((p) => [p.id, p]));
  return room.order.map((id) => byId.get(id)).filter((p): p is PublicPlayer => !!p);
}

/** Players by score, highest first. */
function ranked(room: RoomView): PublicPlayer[] {
  return [...room.players].sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
}

/** The scoreboard: hearts and points this category, and total points. `ranked`: numbered by place. */
function Scores({ room, players, ranked: numbered = false }: { room: RoomView; players: PublicPlayer[]; ranked?: boolean }) {
  return (
    <section className={tv.scores}>
      <ol className={styles.players}>
        {players.map((p) => {
          const lives = room.lives[p.id] ?? 0;
          const out = !numbered && lives === 0;
          return (
            <li
              key={p.id}
              className={`${styles.player} ${!numbered && room.turn === p.id ? styles.current : ""} ${p.connected ? "" : styles.away} ${out ? styles.outPlayer : ""}`}
            >
              {numbered && <span className={styles.rank}>{1 + players.filter((o) => o.score > p.score).length}</span>}
              {dot(p)}
              {/* Out of hearts shows as faded, with empty hearts: no room for an "Out" tag. */}
              <span className={`${styles.playerName} ${tv.name}`}>{p.name}</span>
              {!numbered && <Hearts left={lives} total={room.settings.lives} />}
              <span className={styles.roundPts}>{room.roundPoints[p.id] ? `+${room.roundPoints[p.id]}` : ""}</span>
              <span className={`${styles.total} ${ui.digits}`}>{p.score}</span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
