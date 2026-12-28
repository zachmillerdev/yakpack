// A Betcha room on a phone or computer. Each step of a face-off has its own file beside this one; a TV's screens are in
// Tv.tsx.
import { useEffect, useState } from "react";
import type { JoinError, RoomView } from "../protocol";
import { MAX_PLAYERS } from "../settings";
import { useRoom } from "../lib/useRoom";
import { useBetchaSounds, useMissSound } from "../lib/useSounds";
import LeaveRoom from "../../../lib/rooms/LeaveRoom";
import { forgetLeftRoom, rememberLeftRoom } from "../../../lib/rooms/tickets";
import { useScrollToTopOn } from "../../../lib/rooms/useScrollToTopOn";
import Reconnecting from "../../../lib/ui/Reconnecting";
import Failed from "../../../lib/rooms/Failed";
import SoundToggle from "../../../lib/ui/SoundToggle";
import { MovedNote, useFollowMove } from "../../../lib/rooms/GameSwitch";
import ui from "../../../lib/ui/ui.module.css";
import styles from "../Betcha.module.css";
import { Lobby } from "./Lobby";
import { Judging, Result, useEnding } from "./Ending";
import { Over } from "./Standings";
import { Bidding, Intro } from "./Bidding";
import { Betting } from "./Betting";
import { Naming } from "./Naming";

const JOIN_ERROR_MESSAGES: Record<JoinError, string> = {
  no_room: "There's no room with that code. Check the code and try again.",
  room_full: `That room is full (${MAX_PLAYERS} players).`,
  kicked: "The host removed you from the room.",
};

interface Props {
  code: string;
  name: string;
  onExit: (message?: string) => void;
  movedBy?: string;
}

/** A Betcha room: the lobby, then face-off after face-off (intro, bidding, bets, naming them, the result), then the standings. */
export default function Room({ code, name, onExit, movedBy }: Props) {
  const { room, you, status, error, notice, pending, failed, send, leave, playHere, moved } = useRoom(code, name);
  useFollowMove(moved, room?.players.find((p) => p.id === you)?.name ?? name);
  const [showMoved, setShowMoved] = useState(!!movedBy);
  if (showMoved && room && room.phase !== "lobby") setShowMoved(false);
  const ending = useEnding(room?.faceoff);
  // Each new screen starts at the top (the race, held as it ends, is still the race's screen).
  useScrollToTopOn(room ? `${room.faceoff?.index ?? -1}:${ending ? "naming" : room.phase}` : null);
  useBetchaSounds(room, you);
  useMissSound(notice);
  const inRoom = !!room;
  useEffect(() => {
    if (inRoom) forgetLeftRoom("betcha:left");
  }, [inRoom]);
  useEffect(() => {
    if (error) onExit(JOIN_ERROR_MESSAGES[error]);
  }, [error, onExit]);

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
    if (room.phase !== "lobby" && room.phase !== "over") rememberLeftRoom("betcha:left", room.code);
    leave();
    onExit();
  };
  const fo = room.faceoff;
  const ctx = fo ? { room, fo, you, isHost, send, pending } : null;

  return (
    <div className={styles.play}>
      <Failed failed={failed} />
      {status === "reconnecting" && <Reconnecting onLeave={exit} />}
      {status === "replaced" && <Reconnecting onLeave={exit} onPlayHere={playHere} />}
      {room.phase === "lobby" && showMoved && movedBy && movedBy !== room.players.find((p) => p.id === you)?.name && (
        <MovedNote by={movedBy} game="betcha" />
      )}
      {room.phase === "lobby" && <Lobby room={room} you={you} isHost={isHost} send={send} pending={pending} />}
      {/* Each step slides in (keyed, so it plays again for each face-off's step). */}
      {ctx && room.phase !== "lobby" && room.phase !== "over" && (
        <div key={`${fo!.index}:${ending ? "naming" : stepOf(room.phase)}`} className={styles.step}>
          {room.phase === "intro" && <Intro {...ctx} />}
          {room.phase === "bidding" && <Bidding {...ctx} />}
          {room.phase === "betting" && <Betting {...ctx} />}
          {(room.phase === "naming" || ending) && <Naming {...ctx} notice={notice} ending={ending} />}
          {room.phase === "judging" && !ending && <Judging {...ctx} />}
          {room.phase === "result" && !ending && <Result {...ctx} />}
        </div>
      )}
      {room.phase === "over" && (
        <div className={`${styles.step} ${styles.stepOver}`}>
          <Over room={room} you={you} send={send} />
        </div>
      )}
      <div className={styles.roomFooter}>
        {room.phase === "lobby" ? (
          // The lobby shows the code big at the top already.
          <span />
        ) : (
          <span>
            Room <span className={styles.code}>{room.code}</span>
          </span>
        )}
        <span className={styles.footBtns}>
          <SoundToggle />
          <LeaveRoom className={`${ui.btn} ${ui.small}`} onLeave={exit} />
        </span>
      </div>
    </div>
  );
}

/**
 * Judging and the result share one step, so the result doesn't slide in again after the judging. (While the naming
 * ends, it's still the naming's step: the race stays put under "Time's up!".)
 */
const stepOf = (phase: RoomView["phase"]) => (phase === "judging" || phase === "result" ? "end" : phase);
