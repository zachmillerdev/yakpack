// Ballpark on a TV (the /tv page): the room, big, for everyone to watch while their phones are the controllers. The
// question and who's locked in (never what they guessed), then the reveal as a stadium scoreboard: the answer lights up
// over everyone's guess, hit, points and total, with why and where it's from. It plays the room's sounds (useSounds.ts), so phones only play their own.
import { useEffect, useState } from "react";
import type { MovedMessage } from "../../../lib/rooms/switch";
import { PLAYER_COLORS, type PublicPlayer, type RoomView } from "../protocol";
import { AT_BATS, atBat } from "../atBat";
import { useNow, useRoomScreen } from "../lib/useRoom";
import { useBallparkSounds } from "../lib/useSounds";
import { useTicks } from "../../../lib/useTicks";
import { play, prepare, type SoundName } from "../../../lib/sound";
import { TvConnecting, TvJoin, TvJoinQr, TvLeave, TvStage } from "../../../lib/rooms/tv/TvStage";
import { describeGuess } from "./RevealPanel";
import TimerBar from "../../../lib/ui/TimerBar";
import Medal, { medalPlaces } from "../../../lib/ui/Medal";
import Reconnecting from "../../../lib/ui/Reconnecting";
import SoundToggle from "../../../lib/ui/SoundToggle";
import ui from "../../../lib/ui/ui.module.css";
import reveal from "./RevealPanel.module.css";
import tv from "./Tv.module.css";
import { ReadyMark, ReadyScore, TvReady } from "../../../lib/rooms/Ready";
import HostCrown from "../../../lib/rooms/HostCrown";

/** How long the scoreboard shows "? ? ?" before the answer lights up. */
export const LIGHT_UP_MS = 1500;
/** The last seconds of a question tick, while anyone's still to lock in. */
const FINAL_SECONDS = 5;

interface Props {
  code: string;
  /** Back to entering a code: the room's gone (`no_room`), or the host disconnected this TV (`kicked`). */
  onExit: (reason?: "no_room" | "kicked") => void;
  /** The host switched the room to another game: show that game's room instead. */
  onMoved: (moved: MovedMessage) => void;
}

/** The sounds a TV plays, recorded as soon as it opens (a TV's browser is too slow to build them as they play). */
export const TV_SOUNDS: SoundName[] = ["join", "start", "tick", "tickLast", "batCrack", "homeRun", "next", "winner"];

export default function BallparkTv({ code, onExit, onMoved }: Props) {
  const { room, status, error, moved } = useRoomScreen(code);
  useEffect(() => prepare(TV_SOUNDS), []);
  useBallparkSounds(room, "", true);
  useEffect(() => {
    if (moved) onMoved(moved);
  }, [moved, onMoved]);
  useEffect(() => {
    if (error) onExit(error === "kicked" ? "kicked" : "no_room");
  }, [error, onExit]);

  if (!room) return <TvConnecting code={code} failed={status === "closed"} />;
  const playing = room.phase === "question" || room.phase === "reveal";

  return (
    <>
      {status === "reconnecting" && <Reconnecting onLeave={() => onExit()} />}
      <TvStage>
        <header className={tv.head}>
          <span className={tv.brand}>
            Ball<span>park</span>
          </span>
          <span className={tv.headRight}>
            {playing && (
              <span>
                Question <span className={ui.digits}>{room.round + 1}</span> of {room.totalRounds}
              </span>
            )}
            {/* The lobby shows the code (and the QR code) big already. */}
            {room.phase !== "lobby" && <TvJoinQr game="ballpark" code={room.code} />}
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
        {room.phase === "question" && <TvQuestion key={room.round} room={room} />}
        {room.phase === "reveal" && <TvReveal key={room.round} room={room} />}
        {room.phase === "finished" && <TvFinal room={room} />}
      </TvStage>
    </>
  );
}

const dot = (p: PublicPlayer) => (
  <span className={tv.dot} style={{ background: PLAYER_COLORS[p.color % PLAYER_COLORS.length] }} aria-hidden="true" />
);

function TvLobby({ room }: { room: RoomView }) {
  const { rounds, timer } = room.settings;
  return (
    <div className={tv.center}>
      <TvJoin game="ballpark" code={room.code} />
      <ul className={tv.chips} aria-label="Players">
        {room.players.map((p) => (
          <li key={p.id} className={p.connected ? "" : tv.away}>
            {dot(p)}
            {p.name}
            {p.isHost && <HostCrown />}
            <ReadyMark check={room.ready} id={p.id} />
          </li>
        ))}
      </ul>
      <TvReady room={room} className={tv.foot}>
        {rounds} questions · {timer ? `${timer}s each` : "no time limit"}
      </TvReady>
    </div>
  );
}

/** The question, big, the clock, and who's locked in (not what: that waits for the reveal). */
function TvQuestion({ room }: { room: RoomView }) {
  const question = room.question!;
  const now = useNow(room.deadline != null);
  const secondsLeft = room.deadline ? Math.max(0, Math.ceil((room.deadline - now) / 1000)) : null;
  const players = room.players.filter((p) => p.connected || p.answered);
  const locked = players.filter((p) => p.answered).length;
  useTicks(secondsLeft, secondsLeft != null && secondsLeft <= FINAL_SECONDS && locked < players.length);
  return (
    <div className={tv.center}>
      <h2 className={`${tv.prompt} ${question.prompt.length > 70 ? tv.long : ""}`}>{question.prompt}</h2>
      {room.deadline && secondsLeft != null && (
        <div className={tv.clock}>
          <TimerBar deadline={room.deadline} totalSeconds={room.settings.timer} />
          <span className={`${ui.digits} ${tv.secs} ${secondsLeft <= FINAL_SECONDS ? tv.low : ""}`} role="timer" aria-label="Time left">
            0:{String(secondsLeft).padStart(2, "0")}
          </span>
        </div>
      )}
      <ul className={tv.chips} aria-label="Locked in">
        {players.map((p) => (
          <li key={p.id} className={p.answered ? tv.locked : tv.thinking}>
            {dot(p)}
            {p.name}
            <span className={tv.check} aria-label={p.answered ? "locked in" : "thinking"}>
              {p.answered ? "✓" : "…"}
            </span>
          </li>
        ))}
      </ul>
      <p className={tv.foot}>
        {locked} of {players.length} locked in
      </p>
    </div>
  );
}

/** The scoreboard: "? ? ?", then the answer lights up over everyone's line, ranked by game total, and why. */
function TvReveal({ room }: { room: RoomView }) {
  const question = room.question!;
  const result = room.reveal!;
  const [lit, setLit] = useState(false);
  const homeRun = result.results.some((r) => r.points >= 100);
  useEffect(() => {
    const id = setTimeout(() => {
      setLit(true);
      play(homeRun ? "homeRun" : "batCrack");
    }, LIGHT_UP_MS);
    return () => clearTimeout(id);
  }, [homeRun]);

  const byId = new Map(room.players.map((p) => [p.id, p]));
  const rows = result.results
    .flatMap((r) => {
      const p = byId.get(r.playerId);
      return p ? [{ ...r, player: p }] : [];
    })
    .sort((a, b) => b.player.score - a.player.score || b.points - a.points || a.player.name.localeCompare(b.player.name));
  const answer = lit ? result.answerText : "? ? ?";
  return (
    <div className={`${tv.reveal} ${rows.length > 6 ? tv.crowded : ""}`}>
      <p className={tv.small}>{question.prompt}</p>
      <div className={`${tv.lights} ${lit ? tv.lit : ""}`} aria-live="polite">
        <span className={tv.lightsLabel}>Answer</span>
        <span className={`${tv.lightsText} ${answer.length > 14 ? tv.lightsLong : ""}`}>{answer}</span>
      </div>
      <table className={`${tv.board} ${rows.length > 6 ? tv.tight : ""} ${lit ? "" : tv.hidden}`} aria-busy={!lit}>
        <thead>
          <tr>
            <th>#</th>
            <th>Player</th>
            <th>Guess</th>
            <th>
              <span className={ui.srOnly}>Hit</span>
            </th>
            <th className={tv.num}>Round</th>
            <th className={tv.num}>Total</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const hit = atBat(r.guess, r.points);
            return (
              <tr key={r.playerId}>
                <td className={`${ui.digits} ${tv.rank}`}>{1 + rows.filter((o) => o.player.score > r.player.score).length}</td>
                <td className={tv.player}>
                  {dot(r.player)}
                  <span className={tv.name}>{r.player.name}</span>
                </td>
                <td className={`${ui.digits} ${r.guess == null ? ui.muted : tv.guess}`}>
                  {describeGuess(r, question.unit, question.countLabel, question.pick)}
                </td>
                <td>
                  <span className={`${reveal.hit} ${tv.hit}`} data-result={hit}>
                    {AT_BATS[hit].tag}
                  </span>
                </td>
                <td className={`${tv.num} ${tv.plus}`}>+{r.points}</td>
                <td className={`${tv.num} ${ui.digits} ${tv.total}`}>{r.player.score}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {/* Why that's the answer, and where it's from: with the scores, once the answer's lit. */}
      <div className={`${tv.why} ${lit ? "" : tv.hidden}`}>
        {result.explanation && <p className={tv.whyText}>{result.explanation}</p>}
        <p className={tv.whySource}>Source: {result.source.label}</p>
      </div>
    </div>
  );
}

function TvFinal({ room }: { room: RoomView }) {
  const sorted = [...room.players].sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
  const places = medalPlaces(sorted.map((p) => p.score));
  const top = sorted[0];
  const tie = sorted.length > 1 && sorted[1].score === top?.score;
  return (
    <div className={tv.center}>
      <span className={ui.label}>Final score</span>
      <h2 className={tv.winner}>{!top ? "Game over" : tie ? "It's a tie! 🎉" : `${top.name} wins! 🎉`}</h2>
      <ol className={`${tv.standings} ${sorted.length > 6 ? tv.tight : ""}`}>
        {sorted.map((p, i) => {
          const place = places[i];
          return (
            <li key={p.id} className={place === 1 ? tv.first : ""}>
              <span className={tv.medal}>{place ? <Medal place={place} size={26} /> : dot(p)}</span>
              <span className={tv.name}>{p.name}</span>
              <ReadyScore check={room.ready} id={p.id}>
                <span className={`${ui.digits} ${tv.pts}`}>{p.score}</span>
              </ReadyScore>
            </li>
          );
        })}
      </ol>
      <TvReady room={room} className={tv.foot} />
    </div>
  );
}
