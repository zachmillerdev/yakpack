// Hivemind on a TV (the /tv page): the room, big, for everyone to watch. The category and who's locked in, then everyone's
// answers with the same ones together. The host decides who scores and moves on from their phone, and the TV follows.
import { useEffect } from "react";
import type { MovedMessage } from "../../../lib/rooms/switch";
import type { RoomView } from "../protocol";
import { MODE_GOALS, MODE_NAMES } from "../settings";
import { useNow, useRoomScreen } from "../lib/useRoom";
import { useHivemindSounds } from "../lib/useSounds";
import { useTicks } from "../../../lib/useTicks";
import { TvConnecting, TvJoin, TvJoinQr, TvLeave, TvStage } from "../../../lib/rooms/tv/TvStage";
import Reconnecting from "../../../lib/ui/Reconnecting";
import SoundToggle from "../../../lib/ui/SoundToggle";
import TimerBar from "../../../lib/ui/TimerBar";
import ui from "../../../lib/ui/ui.module.css";
import styles from "../Hivemind.module.css";
import tv from "./Tv.module.css";
import { ReadyMark, ReadyScore, TvReady } from "../../../lib/rooms/Ready";
import HostCrown from "../../../lib/rooms/HostCrown";
import { Dot, Giver, groupsOf, list, missedBy, rightLine } from "./roomParts";

interface Props {
  code: string;
  onExit: (reason?: "no_room" | "kicked") => void;
  onMoved: (moved: MovedMessage) => void;
}

export default function HivemindTv({ code, onExit, onMoved }: Props) {
  const { room, status, error, moved } = useRoomScreen(code);
  useHivemindSounds(room, null);
  useEffect(() => {
    if (moved) onMoved(moved);
  }, [moved, onMoved]);
  useEffect(() => {
    if (error) onExit(error === "kicked" ? "kicked" : "no_room");
  }, [error, onExit]);

  if (!room) return <TvConnecting code={code} failed={status === "closed"} />;
  const playing = room.phase === "round" || room.phase === "reveal";
  return (
    <>
      {status === "reconnecting" && <Reconnecting onLeave={() => onExit()} />}
      <TvStage>
        <header className={tv.head}>
          <span className={tv.brand}>
            Hive<span>mind</span>
          </span>
          <span className={tv.headRight}>
            {playing && (
              <span>
                Round <span className={ui.digits}>{room.index + 1}</span> of {room.count} · {MODE_NAMES[room.settings.mode]}
              </span>
            )}
            {/* The lobby shows the code (and the QR code) big already. */}
            {room.phase !== "lobby" && <TvJoinQr game="hivemind" code={room.code} />}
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
        {room.phase === "round" && <TvRound key={room.index} room={room} />}
        {room.phase === "reveal" && <TvReveal key={room.index} room={room} />}
        {room.phase === "over" && <TvFinal room={room} />}
      </TvStage>
    </>
  );
}

function TvLobby({ room }: { room: RoomView }) {
  const { mode, rounds, seconds } = room.settings;
  return (
    <div className={tv.center}>
      <TvJoin game="hivemind" code={room.code} />
      <ul className={tv.chips} aria-label="Players">
        {room.players.map((p) => (
          <li key={p.id} className={p.connected ? "" : tv.away}>
            <Dot player={p} />
            {p.name}
            {p.isHost && <HostCrown />}
            <ReadyMark check={room.ready} id={p.id} />
          </li>
        ))}
      </ul>
      <TvReady room={room} className={tv.foot}>
        {MODE_NAMES[mode]} · {rounds} rounds · {seconds}s
      </TvReady>
    </div>
  );
}

function TvRound({ room }: { room: RoomView }) {
  const now = useNow(true);
  const left = Math.max(0, Math.ceil(((room.deadline ?? now) - now) / 1000));
  useTicks(left, left <= 5);
  return (
    <div className={tv.center}>
      <h2 className={tv.title}>{room.category}</h2>
      <p className={tv.foot}>{MODE_GOALS[room.settings.mode]}</p>
      <span className={`${tv.seconds} ${left <= 5 ? styles.low : ""}`}>{left}</span>
      <div className={tv.bar}>{room.deadline != null && <TimerBar deadline={room.deadline} totalSeconds={room.settings.seconds} />}</div>
      <ul className={tv.chips} aria-label="Locked in">
        {room.players
          .filter((p) => p.connected || p.answered)
          .map((p) => (
            <li key={p.id} className={p.answered ? tv.in : tv.waiting}>
              <Dot player={p} />
              {p.name}
              {p.answered && <span aria-label="locked in">✓</span>}
            </li>
          ))}
      </ul>
    </div>
  );
}

function TvReveal({ room }: { room: RoomView }) {
  const groups = groupsOf(room);
  const missed = missedBy(room);
  const ranked = [...room.players].sort((a, b) => b.score - a.score);
  return (
    <div className={tv.reveal}>
      <h2 className={tv.title}>{room.category}</h2>
      {!groups.length && <p className={tv.foot}>Nobody answered.</p>}
      <ul className={`${tv.groups} ${groups.length > 4 ? tv.many : ""}`}>
        {groups.map((g, i) => (
          <li key={g.id} className={g.players.some((p) => p.scores) ? tv.scored : ""} style={{ animationDelay: `${0.2 + i * 0.25}s` }}>
            <span className={styles.groupText}>{g.text}</span>
            <span className={styles.givers}>
              {g.players.map((p) => (
                <Giver key={p.id} player={p} />
              ))}
            </span>
          </li>
        ))}
      </ul>
      {missed.length > 0 && groups.length > 0 && <p className={tv.foot}>No answer from {list(missed.map((p) => p.name))}</p>}
      <ol className={tv.scores} aria-label="Scores">
        {ranked.map((p) => (
          <li key={p.id}>
            <Dot player={p} />
            {p.name} <b>{p.score}</b>
          </li>
        ))}
      </ol>
    </div>
  );
}

function TvFinal({ room }: { room: RoomView }) {
  const ranked = [...room.players].sort((a, b) => b.score - a.score);
  const top = ranked[0];
  const tie = ranked.length > 1 && ranked[1]!.score === top?.score;
  let place = 0;
  return (
    <div className={tv.center}>
      <h2 className={tv.title}>{!top || top.score <= 0 ? "Game over!" : tie ? "It's a tie! 🎉" : `${top.name} wins! 🎉`}</h2>
      <ol className={`${tv.standings} ${ranked.length > 4 ? tv.two : ""}`}>
        {ranked.map((p, i) => {
          if (i === 0 || p.score !== ranked[i - 1]!.score) place = i;
          return (
            <li key={p.id} style={{ animationDelay: `${0.3 + i * 0.15}s` }}>
              <span className={styles.place}>{place + 1}</span>
              <Dot player={p} />
              <span>
                {p.name}
                <small>{rightLine(room, p)}</small>
              </span>
              <ReadyScore check={room.ready} id={p.id}>
                <b>{p.score}</b>
              </ReadyScore>
            </li>
          );
        })}
      </ol>
      <TvReady room={room} className={tv.foot} />
    </div>
  );
}
