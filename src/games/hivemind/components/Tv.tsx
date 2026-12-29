// Hivemind on a TV (the /tv page): the room, big, for everyone to watch. The category and who's locked in, then everyone's
// answers with the same ones together, then the standings. The host matches answers and moves on from their phone, and the TV follows.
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
import { ReadyMark, TvReady } from "../../../lib/rooms/Ready";
import HostCrown from "../../../lib/rooms/HostCrown";
import { Climb, useAfterReveal, useFinal } from "./Climb";
import Meadow from "./Meadow";
import { Dot, Givers, GroupText, groupsOf, list, missedBy, waitingFor } from "./roomParts";

interface Props {
  code: string;
  onExit: (reason?: "no_room" | "kicked") => void;
  onMoved: (moved: MovedMessage) => void;
}

export default function HivemindTv({ code, onExit, onMoved }: Props) {
  const { room, status, error, moved } = useRoomScreen(code);
  useHivemindSounds(room, null);
  const afterReveal = useAfterReveal(room);
  useEffect(() => {
    if (moved) onMoved(moved);
  }, [moved, onMoved]);
  useEffect(() => {
    if (error) onExit(error === "kicked" ? "kicked" : "no_room");
  }, [error, onExit]);

  if (!room) return <TvConnecting code={code} failed={status === "closed"} />;
  const playing = room.phase === "round" || room.phase === "reveal" || room.phase === "scores";
  return (
    <>
      {status === "reconnecting" && <Reconnecting onLeave={() => onExit()} />}
      <TvStage backdrop={<Meadow tv />}>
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
        {room.phase === "scores" && (
          <div key={room.index} className={`${tv.center} ${tv.climb}`}>
            <h2 className={tv.title}>Standings</h2>
            <Climb room={room} you={null} />
            {!room.players.find((p) => p.isHost)?.connected && <p className={tv.foot}>{waitingFor(room)}</p>}
          </div>
        )}
        {room.phase === "over" && <TvFinal room={room} climbs={afterReveal} />}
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
              <Dot player={p} bee={p.answered} />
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
  return (
    <div className={tv.reveal}>
      <h2 className={tv.title}>{room.category}</h2>
      {!groups.length && <p className={tv.foot}>Nobody answered.</p>}
      <ul className={`${tv.groups} ${groups.length > 4 ? tv.many : ""}`}>
        {groups.map((g, i) => (
          <li key={g.id} className={g.times ? tv.scored : ""} style={{ animationDelay: `${0.2 + i * 0.25}s` }}>
            <GroupText group={g} mode={room.settings.mode} />
            <span className={styles.givers}>
              <Givers group={g} />
            </span>
          </li>
        ))}
      </ul>
      {missed.length > 0 && groups.length > 0 && <p className={tv.foot}>No answer from {list(missed.map((p) => p.name))}</p>}
      <p className={tv.foot}>{waitingFor(room)}</p>
    </div>
  );
}

/** The last round's points go up, then who won. */
function TvFinal({ room, climbs }: { room: RoomView; climbs: boolean }) {
  const { title, rows } = useFinal(room, null, climbs);
  return (
    <div className={`${tv.center} ${tv.climb}`}>
      <h2 className={tv.title}>{title}</h2>
      {rows}
      <TvReady room={room} className={tv.foot} />
    </div>
  );
}
