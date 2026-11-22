// Slice on a TV (the /tv page): the room, big, for everyone to watch while their phones are the controllers. The TV
// isn't a player and can't do anything; it only shows. It plays the room's music and every sound the whole room
// shares, so phones only play what happens to you (useSounds.ts).
import { useEffect, useState, type ReactNode } from "react";
import { type PublicPlayer, type RoomView } from "../protocol";
import { useNow, useRoomScreen } from "../lib/useRoom";
import { useSliceSounds, useTicks } from "../lib/useSounds";
import { startMusic, stopMusic } from "../../../lib/sound";
import TimerBar, { LOW_TIME_SHARE } from "../../ballpark/components/TimerBar";
import Medal, { medalPlaces } from "../../ballpark/components/Medal";
import Reconnecting from "../../ballpark/components/Reconnecting";
import SoundToggle from "../../ballpark/components/SoundToggle";
import Hearts, { HeartLossBurst } from "./Hearts";
import Pie, { AnswerList, MissChips } from "./Pie";
import { describe, dot, wrongGuesses } from "./Room";
import ui from "../../ballpark/components/ui.module.css";
import styles from "./Slice.module.css";
import tv from "./Tv.module.css";

/** The TV screen is laid out at this size, then scaled to fill the screen (see useFit). */
const WIDTH = 1120;
const HEIGHT = 630;

interface Props {
  code: string;
  /** Back to entering a code, with why (the room's gone, or the host disconnected this TV). */
  onExit: (message?: string) => void;
}

export default function SliceTv({ code, onExit }: Props) {
  const { room, status, error } = useRoomScreen(code);
  useSliceSounds(room, "", true);
  // Music while the room's waiting to start and while turns are played; the end of each category has its own sounds.
  const music = room?.phase === "lobby" || room?.phase === "turns";
  useEffect(() => {
    if (!music) return;
    startMusic("sunnyHop");
    return stopMusic;
  }, [music]);
  useEffect(() => {
    if (error) onExit(error === "kicked" ? "The host disconnected this TV." : "There's no Slice room with that code.");
  }, [error, onExit]);
  const zoom = useFit();

  if (!room) {
    return (
      <div className={tv.stage}>
        <p className={tv.connecting}>{status === "closed" ? "Couldn't connect to the room." : `Connecting to room ${code}…`}</p>
      </div>
    );
  }

  return (
    <>
      {status === "reconnecting" && <Reconnecting onLeave={() => onExit()} />}
      {(room.phase === "turns" || room.phase === "reveal") && (
        <HeartLossBurst key={room.round} lives={room.lives} players={room.players} you="" />
      )}
      <div className={tv.stage}>
        <div className={tv.canvas} style={{ zoom, width: WIDTH, height: HEIGHT }}>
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
              Room <span className={`${ui.digits} ${ui.code}`}>{room.code}</span>
              <SoundToggle />
            </span>
          </header>
          {room.phase === "lobby" && <TvLobby room={room} />}
          {room.phase === "turns" && <TvTurns room={room} />}
          {room.phase === "reveal" && <TvReveal room={room} />}
          {room.phase === "finished" && <TvFinal room={room} />}
        </div>
      </div>
    </>
  );
}

/** How much to scale the WIDTH × HEIGHT screen so it fills the window without spilling over. */
function useFit(): number {
  const fit = () => Math.min(window.innerWidth / WIDTH, window.innerHeight / HEIGHT);
  const [zoom, setZoom] = useState(fit);
  useEffect(() => {
    const onResize = () => setZoom(fit());
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);
  return zoom;
}

function TvLobby({ room }: { room: RoomView }) {
  const host = room.players.find((p) => p.isHost);
  const { timer, lives } = room.settings;
  const rounds = Math.min(room.settings.rounds, room.categoryCount);
  return (
    <div className={tv.lobby}>
      <div>
        <p className={tv.label}>
          Join at <strong>{location.host}/slice</strong> with the code
        </p>
        <p className={`${tv.code} ${ui.digits}`}>{room.code}</p>
        <p className={tv.settings}>
          {rounds} categories · {lives} {lives === 1 ? "heart" : "hearts"} each · {timer ? `${timer}s a turn` : "no time limit"}
        </p>
      </div>
      <div>
        <p className={tv.label}>
          Players <span className={ui.muted}>{room.players.length} of 8</span>
        </p>
        <ul className={tv.lobbyPlayers}>
          {room.players.map((p) => (
            <li key={p.id} className={p.connected ? "" : styles.away}>
              {dot(p)}
              {p.name}
              {p.isHost && <span className={styles.tag}>Host</span>}
            </li>
          ))}
        </ul>
        <p className={ui.muted}>{host ? `Waiting for ${host.name} to start the game…` : "Waiting for players to join…"}</p>
      </div>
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
  const now = useNow(room.deadline != null);
  const secondsLeft = room.deadline ? Math.max(0, Math.ceil((room.deadline - now) / 1000)) : null;
  const timeLow = secondsLeft != null && secondsLeft <= Math.ceil(room.settings.timer * LOW_TIME_SHARE);
  useTicks(secondsLeft, timeLow);
  const byId = new Map(room.players.map((p) => [p.id, p]));
  const turnPlayer = room.turn ? byId.get(room.turn) : undefined;
  const last = room.log[room.log.length - 1];
  const justOut = last && last.result !== "right" && (room.lives[last.playerId] ?? 0) === 0;
  return (
    <>
      <Title room={room} />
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
          <div className={tv.turn}>
            <p className={tv.turnName}>
              {dot(turnPlayer)}
              <span>
                <strong>{turnPlayer?.name ?? "Someone"}</strong> is guessing
              </span>
            </p>
            {room.deadline && room.settings.timer ? (
              <div className={styles.clock}>
                <TimerBar deadline={room.deadline} totalSeconds={room.settings.timer} />
                <span className={`${styles.clockSecs} ${timeLow ? styles.timerLow : ""}`}>
                  <span className={ui.digits}>{secondsLeft}</span>s
                </span>
              </div>
            ) : null}
          </div>
          <AnswerList answers={category.answers} remaining={category.remaining} players={room.players} />
          <MissChips misses={wrongGuesses(room.log)} />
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
        <div className={tv.pieBox}>
          <Pie answers={category.answers} remaining={0} players={room.players} revealed />
        </div>
        <div className={tv.middle}>
          <AnswerList answers={category.answers} remaining={0} players={room.players} revealed />
          <p className={styles.source}>
            {category.measure} · Source: {category.source.label}
          </p>
        </div>
        <div>
          <Scores room={room} players={ranked(room)} ranked />
          <p className={`${ui.muted} ${tv.waiting}`}>Waiting for {host?.name ?? "the host"} to continue…</p>
        </div>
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
            <span className={`${styles.total} ${ui.digits}`}>{p.score}</span>
          </li>
        ))}
      </ol>
      <p className={ui.muted}>The host can start another game.</p>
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
              <span className={styles.playerName}>
                {p.name}
                {out && <span className={`${styles.tag} ${styles.outTag}`}>Out</span>}
              </span>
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
