// A Her name room on a phone or computer. The lobby, a round, its reveal and the end each have their own file beside
// this one; a TV's screens are in Tv.tsx.
import { useEffect, useRef, useState } from "react";
import type { JoinError, RoomView } from "../protocol";
import { MAX_PLAYERS } from "../settings";
import { loadWomen, type Women } from "../women";
import { useRoom } from "../lib/useRoom";
import { loadSeen, rememberSeen } from "../lib/seen";
import RoomFooter from "../../../lib/rooms/RoomFooter";
import { forgetLeftRoom, rememberLeftRoom } from "../../../lib/rooms/tickets";
import { useScrollToTopOn } from "../../../lib/rooms/useScrollToTopOn";
import Reconnecting from "../../../lib/ui/Reconnecting";
import Failed from "../../../lib/rooms/Failed";
import { play } from "../../../lib/sound";
import { MovedNote, useFollowMove } from "../../../lib/rooms/GameSwitch";
import ui from "../../../lib/ui/ui.module.css";
import styles from "../HerName.module.css";
import r from "./Room.module.css";
import { Lobby } from "./Lobby";
import { Over } from "./Over";
import { RoomReveal } from "./RoomReveal";
import { Round } from "./Round";

/** If the list of women doesn't load, it's asked for again after this long. */
const RETRY_MS = 3_000;

const JOIN_ERROR_MESSAGES: Record<JoinError, string> = {
  no_room: "There's no room with that code. Check the code and try again.",
  room_full: `That room is full (${MAX_PLAYERS} players).`,
  kicked: "The host removed you from the room.",
};

interface Props {
  code: string;
  name: string;
  /** Back to the home screen, with a message if joining failed. */
  onExit: (message?: string) => void;
  /** Arrived from a room that switched to this game: who switched (see GameSwitch.tsx). */
  movedBy?: string;
}

/** A room with friends: the lobby, then a category a round (everyone names a woman), its reveal, and the final points. */
export default function Room({ code, name, onExit, movedBy }: Props) {
  const { room, you, status, error, pending, failed, send, leave, playHere, moved } = useRoom(code, name);
  useFollowMove(moved, room?.players.find((p) => p.id === you)?.name ?? name);
  const [showMoved, setShowMoved] = useState(!!movedBy);
  if (showMoved && room && room.phase !== "lobby") setShowMoved(false);
  // A new screen opens at the top, and so does locking in your answer.
  const lockedIn = !!room?.mine;
  useScrollToTopOn(room ? `${room.phase}:${room.index}:${lockedIn}` : null);
  // What you've played lately, for the room to pick others; and each round's category, once it's played.
  const connected = status === "open" && !!you;
  useEffect(() => {
    if (connected) send({ type: "seen", ids: loadSeen() });
  }, [connected, send]);
  const playing = room?.phase === "round" ? room.category : null;
  useEffect(() => {
    if (playing) rememberSeen(playing);
  }, [playing]);
  // The list of women, fetched while the lobby's open, so the first round can judge answers straight away.
  const [women, setWomen] = useState<Women | null>(null);
  const [noWomen, setNoWomen] = useState(false);
  useEffect(() => {
    let cancelled = false;
    let retry: ReturnType<typeof setTimeout>;
    const load = () =>
      loadWomen().then(
        (w) => !cancelled && setWomen(w),
        () => {
          if (cancelled) return;
          setNoWomen(true);
          retry = setTimeout(load, RETRY_MS);
        },
      );
    void load();
    return () => {
      cancelled = true;
      clearTimeout(retry);
    };
  }, []);
  const inRoom = !!room;
  useEffect(() => {
    if (inRoom) forgetLeftRoom("her-name:left");
  }, [inRoom]);
  useEffect(() => {
    if (error) onExit(JOIN_ERROR_MESSAGES[error]);
  }, [error, onExit]);
  useWinnerSound(room);

  if (!room || !you) {
    return (
      <section className={ui.panel}>
        <p className={ui.muted}>{status === "closed" ? "Couldn't connect to the room." : `Joining room ${code}…`}</p>
        {status === "closed" && (
          <button className={ui.btn} type="button" onClick={() => onExit()}>
            Back
          </button>
        )}
      </section>
    );
  }

  const isHost = !!room.players.find((p) => p.id === you)?.isHost;
  const exit = () => {
    if (room.phase === "round" || room.phase === "reveal") rememberLeftRoom("her-name:left", room.code);
    leave();
    onExit();
  };

  return (
    <>
      <Failed failed={failed} />
      {status === "reconnecting" && <Reconnecting onLeave={exit} />}
      {status === "replaced" && <Reconnecting onLeave={exit} onPlayHere={playHere} />}
      {room.phase === "lobby" && showMoved && movedBy && movedBy !== room.players.find((p) => p.id === you)?.name && (
        <MovedNote by={movedBy} game="her-name" />
      )}
      {room.phase === "lobby" && <Lobby room={room} you={you} isHost={isHost} send={send} pending={pending} />}
      {(room.phase === "round" || room.phase === "reveal") && (
        <>
          <span className={`${ui.muted} ${styles.roundInfo}`}>
            Round {room.index + 1} of {room.count}
          </span>
          {room.phase === "round" ? (
            <Round key={room.index} room={room} you={you} send={send} women={women} failed={noWomen} />
          ) : (
            <RoomReveal key={room.index} room={room} you={you} isHost={isHost} send={send} pending={pending} />
          )}
        </>
      )}
      {room.phase === "over" && <Over room={room} you={you} send={send} />}
      <RoomFooter code={room.phase === "lobby" ? null : room.code} onLeave={exit} codeClass={r.code} />
    </>
  );
}

/** The winner's chord as the final standings come up (without a TV: then the TV plays it). */
function useWinnerSound(room: RoomView | null): void {
  const phase = useRef(room?.phase);
  useEffect(() => {
    const before = phase.current;
    phase.current = room?.phase;
    if (room?.phase === "over" && before && before !== "over" && room.screens === 0) play("winner");
  }, [room?.phase, room?.screens]);
}
