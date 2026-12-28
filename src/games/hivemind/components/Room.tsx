// A Hivemind room on a phone or computer. The lobby, a round, its reveal, the standings after it and the end each have their own file beside this one; a TV's screens are in
// Tv.tsx.
import { useEffect, useState } from "react";
import type { JoinError } from "../protocol";
import { MAX_PLAYERS } from "../settings";
import { useRoom } from "../lib/useRoom";
import { useHivemindSounds } from "../lib/useSounds";
import LeaveRoom from "../../../lib/rooms/LeaveRoom";
import { forgetLeftRoom, rememberLeftRoom } from "../../../lib/rooms/tickets";
import { useScrollToTopOn } from "../../../lib/rooms/useScrollToTopOn";
import Reconnecting from "../../../lib/ui/Reconnecting";
import Failed from "../../../lib/rooms/Failed";
import SoundToggle from "../../../lib/ui/SoundToggle";
import { MovedNote, useFollowMove } from "../../../lib/rooms/GameSwitch";
import ui from "../../../lib/ui/ui.module.css";
import styles from "../Hivemind.module.css";
import HelpSheet from "./HelpSheet";
import { Lobby } from "./Lobby";
import { Over } from "./Standings";
import { Reveal } from "./Reveal";
import { Scores } from "./Climb";
import { Round } from "./Round";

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

/** A Hivemind room: the lobby, then a category a round with its reveal and the standings, then the end. */
export default function Room({ code, name, onExit, movedBy }: Props) {
  const { room, you, status, error, pending, failed, send, leave, playHere, moved } = useRoom(code, name);
  useFollowMove(moved, room?.players.find((p) => p.id === you)?.name ?? name);
  const [showMoved, setShowMoved] = useState(!!movedBy);
  if (showMoved && room && room.phase !== "lobby") setShowMoved(false);
  // A new screen opens at the top, and so does locking in your answer.
  useScrollToTopOn(room ? `${room.phase}:${room.index}:${!!room.mine}` : null);
  useHivemindSounds(room, you);
  const [help, setHelp] = useState(false);
  const inRoom = !!room;
  useEffect(() => {
    if (inRoom) forgetLeftRoom("hivemind:left");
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
    if (room.phase !== "lobby" && room.phase !== "over") rememberLeftRoom("hivemind:left", room.code);
    leave();
    onExit();
  };
  return (
    <div className={styles.play}>
      <Failed failed={failed} />
      {status === "reconnecting" && <Reconnecting onLeave={exit} />}
      {status === "replaced" && <Reconnecting onLeave={exit} onPlayHere={playHere} />}
      {room.phase === "lobby" && showMoved && movedBy && movedBy !== room.players.find((p) => p.id === you)?.name && (
        <MovedNote by={movedBy} game="hivemind" />
      )}
      {room.phase === "lobby" && <Lobby room={room} you={you} isHost={isHost} send={send} pending={pending} onHelp={() => setHelp(true)} />}
      {room.phase === "round" && <Round key={room.index} room={room} you={you} send={send} />}
      {room.phase === "reveal" && <Reveal key={room.index} room={room} you={you} isHost={isHost} send={send} pending={pending} />}
      {room.phase === "scores" && <Scores key={room.index} room={room} you={you} isHost={isHost} send={send} pending={pending} />}
      {room.phase === "over" && <Over room={room} you={you} send={send} />}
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
          <button
            className={`${ui.btn} ${ui.iconBtn}`}
            type="button"
            aria-label="How to play"
            title="How to play"
            onClick={() => setHelp(true)}
          >
            ?
          </button>
          <SoundToggle />
          <LeaveRoom className={`${ui.btn} ${ui.small}`} onLeave={exit} />
        </span>
      </div>
      {help && <HelpSheet onClose={() => setHelp(false)} />}
    </div>
  );
}
