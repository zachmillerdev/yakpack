// Dibs on a TV (the /tv page): the room, big, for everyone to watch. Phones keep their own grid to trace on; the TV
// shows the round's grid, theme and clock, how many words each player has (never which: those wait for the reveal),
// then plays the reveal and shows the standings. It plays the room's music (all the time, but for the countdown) and shared sounds (the countdown, the last
// seconds' ticks, "Time's up!", the reveal), so phones only play their own words'.
import type { MovedMessage } from "../../../lib/rooms/switch";
import { useCallback, useEffect, useRef, useState } from "react";
import { PLAYER_COLORS, findersOf, type PublicPlayer, type RoomView } from "../protocol";
import { HIDDEN_POINTS, TIME_UP_MS } from "../settings";
import { getTheme } from "../themes";
import { findPath } from "../solver";
import { useNow, useRoomScreen } from "../lib/useRoom";
import { serverNow } from "../../../lib/rooms/clock";
import { play, prepare, setMusicLevel, startMusic, stopMusic, type SoundName } from "../../../lib/sound";
import { TvConnecting, TvJoin, TvJoinQr, TvLeave, TvStage } from "../../../lib/rooms/tv/TvStage";
import Reconnecting from "../../ballpark/components/Reconnecting";
import SoundToggle from "../../ballpark/components/SoundToggle";
import Grid from "./Grid";
import Reveal from "./Reveal";
import Words, { clock } from "./Words";
import { hiddenFinders, shareLine } from "../lib/finders";
import { FINAL_SECONDS, useFinalTicks } from "./Play";
import ui from "../../ballpark/components/ui.module.css";
import styles from "../Dibs.module.css";
import tv from "./Tv.module.css";
import HostCrown from "../../../lib/rooms/HostCrown";

/** How loud the music is during the reveal, as a share of usual. */
const REVEAL_MUSIC_LEVEL = 0.7;

interface Props {
  code: string;
  /** Back to entering a code: the room's gone (`no_room`), or the host disconnected this TV (`kicked`). */
  onExit: (reason?: "no_room" | "kicked") => void;
  /** The host switched the room to another game: show that game's room instead. */
  onMoved: (moved: MovedMessage) => void;
}

/**
 * The sounds a TV plays, recorded as soon as it opens: a TV's browser is slow, and building a sound note by note while
 * recording it, in the middle of the reveal's quick run of letters, cuts the sounds short.
 */
export const TV_SOUNDS: SoundName[] = ["tick", "start", "timesUp", "letter", "themeWord", "hiddenWord", "winner"];

export default function DibsTv({ code, onExit, onMoved }: Props) {
  const { room, status, error, moved, send } = useRoomScreen(code);
  useEffect(() => prepare(TV_SOUNDS), []);
  useEffect(() => {
    if (moved) onMoved(moved);
  }, [moved, onMoved]);
  useEffect(() => {
    if (error) onExit(error === "kicked" ? "kicked" : "no_room");
  }, [error, onExit]);

  // When the clock runs out, the round stays a moment with "Time's up!" over it, as on the phones, then the reveal.
  // The room has moved on by then, so the round's last view is kept for it.
  const [lastRound, setLastRound] = useState<RoomView | null>(null);
  const [ending, setEnding] = useState<RoomView | null>(null);
  if (room?.phase === "playing" && lastRound !== room) setLastRound(room);
  if (room && room.phase !== "playing" && lastRound) {
    setLastRound(null);
    const end = lastRound.deadline && Math.min(lastRound.deadline, serverNow());
    if (room.phase === "over" && end && serverNow() < end + TIME_UP_MS) setEnding({ ...lastRound, deadline: end });
  }
  useEffect(() => {
    if (!ending?.deadline) return;
    const id = setTimeout(() => setEnding(null), Math.max(0, ending.deadline + TIME_UP_MS - serverNow()));
    return () => clearTimeout(id);
  }, [ending]);

  // The reveal plays once per round, unless the host skips it.
  const revealKey = room?.phase === "over" && room.grid ? `${room.grid.letters}:${room.claims.length}` : null;
  const [revealedKey, setRevealedKey] = useState<string | null>(null);
  // Done: the room hears it too, so phones waiting for the TV show the standings now, in step with it.
  const markRevealed = useCallback(() => {
    setRevealedKey(revealKey);
    send({ type: "revealDone" });
  }, [revealKey, send]);
  const round = room?.phase === "playing" ? room : ending;
  const showingReveal =
    !!room && !round && room.phase === "over" && room.claims.length > 0 && !room.revealSkipped && revealedKey !== revealKey;
  // Skipped part way: the reveal's own ending (the winner's sound) never came, so it plays here.
  const skipped = !!room?.revealSkipped;
  const wasRevealing = useRef(false);
  useEffect(() => {
    if (wasRevealing.current && !showingReveal && skipped) play("winner");
    wasRevealing.current = showingReveal;
  }, [showingReveal, skipped]);

  // Music the whole time, apart from the 3-2-1 countdown (it starts again just after the "start" notes), and quieter
  // during the reveal, so the words being revealed come first.
  const now = useNow(room?.phase === "playing");
  const counting = room?.phase === "playing" && now < (room.startsAt ?? 0);
  const music = !!room && !counting;
  const afterCountdown = room?.phase === "playing";
  // (Started again only when `music` changes: the round ending mustn't restart it.)
  useEffect(() => {
    if (!music) return;
    startMusic("musicBox", afterCountdown ? 0.5 : 0);
    return stopMusic;
  }, [music]); // oxlint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (music) setMusicLevel(showingReveal ? REVEAL_MUSIC_LEVEL : 1);
  }, [music, showingReveal]);

  if (!room) return <TvConnecting code={code} failed={status === "closed"} />;

  return (
    <>
      {status === "reconnecting" && <Reconnecting onLeave={() => onExit()} />}
      <TvStage>
        <header className={tv.head}>
          <span className={tv.brand}>
            Dib<span>s</span>
          </span>
          <span className={tv.headRight}>
            {/* The lobby shows the code (and the QR code) big already. */}
            {room.phase !== "lobby" && <TvJoinQr game="dibs" code={room.code} />}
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
        {round && <TvRound room={round} />}
        {!round &&
          room.phase === "over" &&
          (showingReveal ? <Reveal key={revealKey} room={room} onDone={markRevealed} tv /> : <TvOver room={room} />)}
      </TvStage>
    </>
  );
}

const dot = (p: PublicPlayer | undefined) => (
  <span className={styles.dot} style={{ background: p ? PLAYER_COLORS[p.color % PLAYER_COLORS.length] : undefined }} aria-hidden="true" />
);

function TvLobby({ room }: { room: RoomView }) {
  const host = room.players.find((p) => p.isHost);
  const { mode, size, seconds } = room.settings;
  return (
    <div className={tv.lobby}>
      <TvJoin game="dibs" code={room.code} />
      <ul className={tv.lobbyPlayers} aria-label="Players">
        {room.players.map((p) => (
          <li key={p.id} className={p.connected ? "" : tv.away}>
            {dot(p)}
            {p.name}
            {p.isHost && <HostCrown />}
          </li>
        ))}
      </ul>
      <p className={tv.foot}>
        {host ? `Waiting for ${host.name} to start` : "Waiting for players"} · {size}×{size} grid · {seconds / 60} min ·{" "}
        {mode === "share" ? "everyone scores what they find" : "a surprise theme"}
      </p>
    </div>
  );
}

/** A round: the 3-2-1 countdown with the theme, then the grid, the clock, and everyone's word count. */
function TvRound({ room }: { room: RoomView }) {
  const grid = room.grid!;
  const theme = getTheme(grid.theme);
  const now = useNow(true);
  const startsAt = room.startsAt ?? 0;
  const deadline = room.deadline ?? now;
  const count = now < startsAt ? Math.ceil((startsAt - now) / 1000) : 0;
  const started = count === 0;
  const timeUp = started && now >= deadline;
  // The room's sounds: a tick each second of the countdown, the start, and "Time's up!" (if it ran out while showing).
  const [wasCounting] = useState(!started);
  const [ranHere, setRanHere] = useState(false);
  if (started && !timeUp && !ranHere) setRanHere(true);
  useEffect(() => {
    if (count > 0) play("tick");
  }, [count]);
  useEffect(() => {
    if (started && wasCounting) play("start");
  }, [started, wasCounting]);
  useEffect(() => {
    if (timeUp && ranHere) play("timesUp");
  }, [timeUp, ranHere]);
  // …and a tick for each of the last seconds.
  useFinalTicks(Math.min(deadline - now, deadline - startsAt), started && !timeUp);

  if (!started) {
    return (
      <div className={`${styles.countdown} ${styles.tvCountdown}`} role="timer" aria-label={`Starting in ${count}`}>
        <span className={styles.countdownLabel}>This round's theme</span>
        <span className={styles.countdownTheme}>
          <span className={styles.countdownEmoji} aria-hidden="true">
            {theme?.emoji}
          </span>
          {theme?.title ?? grid.theme}
        </span>
        <span key={count} className={styles.countdownNumber} aria-hidden="true">
          {count}
        </span>
      </div>
    );
  }

  const left = Math.min(deadline - now, deadline - startsAt);
  const final = !timeUp && left <= FINAL_SECONDS * 1000;
  const words = new Map<string, number>();
  for (const c of room.claims) for (const id of findersOf(c)) words.set(id, (words.get(id) ?? 0) + 1);
  // Most words first (a count, not points: nobody knows the score until the reveal).
  const players = [...room.players].sort((a, b) => (words.get(b.id) ?? 0) - (words.get(a.id) ?? 0) || a.name.localeCompare(b.name));
  return (
    <div className={tv.play}>
      <div className={`${styles.gridStage} ${timeUp ? styles.gridDone : ""}`}>
        <Grid letters={grid.letters} size={grid.size} still className={styles.tvGrid} />
        {timeUp && (
          <div className={styles.timeUp} role="status">
            <span>Time's up!</span>
          </div>
        )}
      </div>
      <div className={tv.side}>
        <div className={tv.themeRow}>
          <span className={`${styles.themeBadge} ${tv.theme}`}>
            <span aria-hidden="true">{theme?.emoji}</span> {theme?.title ?? grid.theme}
          </span>
          <span
            key={final ? Math.ceil(left / 1000) : "clock"}
            className={`${styles.timer} ${tv.timer} ${left < 15_000 ? styles.low : ""} ${final ? styles.final : ""}`}
            role="timer"
            aria-label="Time left"
          >
            {clock(left)}
          </span>
        </div>
        <span className={`${styles.kicker} ${tv.kicker}`}>Words so far</span>
        <ol className={tv.counts} aria-label="Words so far">
          {players.map((p) => (
            <li key={p.id} className={p.connected ? "" : tv.away}>
              {dot(p)}
              <span className={tv.name}>{p.name}</span>
              <b key={words.get(p.id) ?? 0} className={styles.revealBump}>
                {words.get(p.id) ?? 0}
              </b>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

const MEDALS = ["🥇", "🥈", "🥉"];

/** After the reveal: the grid with the best word traced, the best words nobody called, and the standings. */
function TvOver({ room }: { room: RoomView }) {
  const grid = room.grid;
  const theme = grid ? getTheme(grid.theme) : undefined;
  const ranked = [...room.players].sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
  const top = ranked[0];
  const tie = ranked.length > 1 && ranked[1].score === top?.score;
  const host = room.players.find((p) => p.isHost);
  const finders = hiddenFinders(room);
  const share = room.settings.mode === "share";
  let place = 0;
  return (
    <div className={tv.over}>
      {grid && (
        <div className={tv.overGrid}>
          <Grid
            letters={grid.letters}
            size={grid.size}
            still
            trace={{ word: grid.hidden, path: findPath(grid.letters, grid.hidden) ?? [] }}
            className={styles.tvMini}
          />
          <p className={tv.caption}>
            ⭐ {finders ? `${finders} found the best word:` : "Nobody found the best word:"} <b>{grid.hidden}</b>
            {finders && ` · +${HIDDEN_POINTS}`}
          </p>
          {room.missed.length > 0 && (
            <div className={tv.missed}>
              <span className={styles.kicker}>{share ? "Nobody found" : "Nobody called dibs on"}</span>
              <Words words={room.missed} />
            </div>
          )}
        </div>
      )}
      <div className={tv.standings}>
        {grid && (
          <span className={styles.themeBadge}>
            <span aria-hidden="true">{theme?.emoji}</span> {theme?.title ?? grid.theme}
          </span>
        )}
        <h2 className={tv.winner}>{!top || top.score === 0 ? "Time!" : tie ? "It's a tie! 🎉" : `${top.name} wins! 🎉`}</h2>
        <ol className={`${styles.standings} ${styles.winnerList} ${tv.list}`}>
          {ranked.map((p, i) => {
            if (i === 0 || p.score !== ranked[i - 1].score) place = i;
            return (
              <li key={p.id} className={place === 0 && p.score > 0 ? styles.first : ""}>
                <span aria-hidden="true">{MEDALS[place] ?? dot(p)}</span>
                <span className={tv.name}>
                  {p.name}
                  {share && <small className={styles.standSub}>{shareLine(room, p.id)}</small>}
                </span>
                <span className={styles.pts}>{p.score}</span>
              </li>
            );
          })}
        </ol>
        <p className={tv.waiting}>Waiting for {host?.name ?? "the host"} to start the next game…</p>
      </div>
    </div>
  );
}
