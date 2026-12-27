// A Wildcard room on a phone or computer. The lobby, a round, its reveal and the standings each have their own file beside
// this one; a TV's screens are in Tv.tsx.
import { useEffect, useRef, useState } from "react";
import type { JoinError, RoomView } from "../protocol";
import { MAX_PLAYERS } from "../settings";
import { loadAnimals, type Animals } from "../animals";
import { useRoom } from "../lib/useRoom";
import { loadSeen, rememberSeen } from "../lib/seen";
import { forgetLeftRoom, rememberLeftRoom } from "../../../lib/rooms/tickets";
import { useScrollToTopOn } from "../../../lib/rooms/useScrollToTopOn";
import Reconnecting from "../../../lib/ui/Reconnecting";
import { useRejected } from "../../../lib/useRejected";
import SoundToggle from "../../../lib/ui/SoundToggle";
import { play } from "../../../lib/sound";
import { MovedNote, useFollowMove } from "../../../lib/rooms/GameSwitch";
import ui from "../../../lib/ui/ui.module.css";
import r from "./Room.module.css";
import { Lobby } from "./Lobby";
import { Reveal } from "./Reveal";
import { Round } from "./Round";
import { Over } from "./Standings";

const JOIN_ERROR_MESSAGES: Record<JoinError, string> = {
  no_room: "There's no room with that code. Check the code and try again.",
  room_full: `That room is full (${MAX_PLAYERS} players).`,
  game_in_progress: "That room's game has already started.",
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

/** A room with friends: the lobby, then a category a round (everyone names an animal), its reveal, and the standings. */
export default function Room({ code, name, onExit, movedBy }: Props) {
  const { room, you, status, error, send, leave, playHere, moved } = useRoom(code, name);
  useFollowMove(moved, room?.players.find((p) => p.id === you)?.name ?? name);
  const [showMoved, setShowMoved] = useState(!!movedBy);
  if (showMoved && room && room.phase !== "lobby") setShowMoved(false);
  // A new screen opens at the top, and so does locking in your answer.
  const lockedIn = !!room?.players.find((p) => p.id === you)?.answered;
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
  // The animal list, fetched while the lobby's open, so the first round can judge answers straight away.
  const [animals, setAnimals] = useState<Animals | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let cancelled = false;
    loadAnimals().then(
      (a) => !cancelled && setAnimals(a),
      () => !cancelled && setFailed(true),
    );
    return () => {
      cancelled = true;
    };
  }, []);
  const [rejected, reject] = useRejected(`${room?.index}:${room?.category}`);
  const inRoom = !!room;
  useEffect(() => {
    if (inRoom) forgetLeftRoom("wildcard:left");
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
    if (room.phase === "round" || room.phase === "reveal") rememberLeftRoom("wildcard:left", room.code);
    leave();
    onExit();
  };

  return (
    <>
      {status === "reconnecting" && <Reconnecting onLeave={exit} />}
      {status === "replaced" && <Reconnecting onLeave={exit} onPlayHere={playHere} />}
      {room.phase === "lobby" && showMoved && movedBy && movedBy !== room.players.find((p) => p.id === you)?.name && (
        <MovedNote by={movedBy} game="wildcard" />
      )}
      {room.phase === "lobby" && <Lobby room={room} you={you} isHost={isHost} send={send} />}
      {/* A round and its reveal: one column down the middle on desktop, like the Daily hand. */}
      {(room.phase === "round" || room.phase === "reveal") && (
        <div className={r.play}>
          {room.phase === "round" ? (
            <Round key={room.index} room={room} you={you} send={send} animals={animals} failed={failed} onReject={reject} />
          ) : (
            <Reveal key={room.index} room={room} you={you} isHost={isHost} send={send} rejected={rejected} />
          )}
        </div>
      )}
      {room.phase === "over" && <Over room={room} you={you} isHost={isHost} send={send} />}
      <div className={r.footer}>
        <span>
          Room <b className={r.code}>{room.code}</b>
        </span>
        <span className={r.footerRight}>
          <SoundToggle className={r.ghost} />
          <button className={`${ui.btn} ${r.ghost} ${r.small}`} type="button" onClick={exit}>
            Leave room
          </button>
        </span>
      </div>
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
