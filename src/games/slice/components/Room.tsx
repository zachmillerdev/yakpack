// A Slice room on a phone or computer, with friends or for the Daily pie. Each screen has its own file beside this one; a
// TV's screens are in Tv.tsx.
import { useEffect, useState } from "react";
import { type JoinError, MAX_PLAYERS } from "../protocol";
import { useRoom } from "../lib/useRoom";
import { useCountdown, useSliceMusic, useSliceSounds } from "../lib/useSounds";
import Countdown from "./Countdown";
import { HeartLossBurst } from "./Hearts";
import Reconnecting from "../../../lib/ui/Reconnecting";
import SoundToggle from "../../../lib/ui/SoundToggle";
import LeaveRoom from "../../../lib/rooms/LeaveRoom";
import { forgetLeftRoom, rememberLeftRoom } from "../../../lib/rooms/tickets";
import { useScrollToTopOn } from "../../../lib/rooms/useScrollToTopOn";
import ui from "../../../lib/ui/ui.module.css";
import styles from "./Slice.module.css";
import { MovedNote, useFollowMove } from "../../../lib/rooms/GameSwitch";
import { Final } from "./Final";
import { Lobby } from "./Lobby";
import { Turns } from "./Turns";
import { Reveal } from "./Reveal";

const JOIN_ERROR_MESSAGES: Record<JoinError, string> = {
  no_room: "There's no room with that code. Check the code and try again.",
  room_full: `That room is full (${MAX_PLAYERS} players).`,
  game_in_progress: "That room's game has already started. Ask the host to let you know when the next one begins.",
  kicked: "The host removed you from the room.",
  finished: "You've already finished this pie.",
};

interface Props {
  code: string;
  name: string;
  /** Back to the home screen, with a message if joining failed. */
  onExit: (message?: string) => void;
  /** A daily pie: the day (like "2026-11-15") to play, alone, in your own room. */
  daily?: string;
  /** A daily pie, once it's over and saved (or already finished before). */
  onFinished?: () => void;
  /** Arrived from a room that switched to Slice: who switched (see GameSwitch.tsx). */
  movedBy?: string;
}

export default function Room({ code, name, onExit, daily, onFinished, movedBy }: Props) {
  const { room, you, status, error, notice, sending, send, leave, playHere, moved } = useRoom(code, name, daily);
  // As the name you have now (you may have changed it in the lobby, or been given one).
  useFollowMove(moved, room?.players.find((p) => p.id === you)?.name ?? name);
  // "Ann switched to Slice", until the first game starts.
  const [showMoved, setShowMoved] = useState(!!movedBy);
  if (showMoved && room && room.phase !== "lobby") setShowMoved(false);
  useSliceSounds(room, you);
  // (With a TV showing the room, it plays the countdown's sounds.)
  const count = useCountdown(room?.startsAt ?? null, !!room && !room.screens);
  // A daily pie, or a room you're alone in with no TV, has music while it's played (not a room with friends, where
  // every phone would play it at once; a TV plays its own).
  const alone = !!room && (!!room.daily || (room.players.length === 1 && !room.screens));
  useSliceMusic(room, count, alone && (room.phase === "turns" || room.phase === "reveal"));
  useScrollToTopOn(room ? `${room.phase}-${room.round}` : null);
  // Back in a room, so the home screen no longer needs to offer the one you left.
  const inRoom = !!room;
  useEffect(() => {
    if (inRoom) forgetLeftRoom("slice:left");
  }, [inRoom]);

  useEffect(() => {
    if (error === "finished" && onFinished) onFinished();
    else if (error) onExit(JOIN_ERROR_MESSAGES[error]);
  }, [error, onExit, onFinished]);

  // A daily pie goes to its results page once the game's over and saved.
  const over = room?.phase === "finished" && !!room.daily?.saved;
  useEffect(() => {
    if (over) onFinished?.();
  }, [over, onFinished]);

  if (!room || !you) {
    return (
      <section className={ui.panel}>
        <p className={ui.muted}>
          {status === "closed" ? "Couldn't connect to the room." : daily ? "Warming up the pie…" : `Joining room ${code}…`}
        </p>
        {status === "closed" && (
          <button className={ui.btn} type="button" onClick={() => onExit()}>
            Back
          </button>
        )}
      </section>
    );
  }

  const isHost = !!room.players.find((p) => p.id === you)?.isHost;
  const midGame = room.phase === "turns" || room.phase === "reveal";
  const exit = () => {
    if (midGame && !room.daily) rememberLeftRoom("slice:left", room.code);
    leave();
    onExit();
  };

  return (
    <div className={styles.panels}>
      {status === "reconnecting" && <Reconnecting onLeave={exit} />}
      {status === "replaced" && <Reconnecting onLeave={exit} onPlayHere={playHere} />}

      {/*
        The big heartbreak, on everyone's screen whenever anyone loses a life. Here rather than inside the category
        so it keeps playing when a last life ends the category and the page switches to the results.
      */}
      {(room.phase === "turns" || room.phase === "reveal") && (
        <HeartLossBurst key={room.round} lives={room.lives} players={room.players} you={you} />
      )}

      {room.phase === "lobby" && showMoved && movedBy && movedBy !== room.players.find((p) => p.id === you)?.name && (
        <MovedNote by={movedBy} game="slice" />
      )}
      {room.phase === "lobby" && <Lobby room={room} you={you} isHost={isHost} send={send} />}
      {room.phase === "turns" && count > 0 && (
        <section className={ui.panel}>
          <Countdown category={room.category!} count={count} round={room.round} />
        </section>
      )}
      {room.phase === "turns" && count === 0 && (
        <Turns room={room} you={you} isHost={isHost} send={send} notice={notice} sending={sending} />
      )}
      {room.phase === "reveal" && <Reveal room={room} you={you} isHost={isHost} send={send} />}
      {room.phase === "finished" &&
        (room.daily ? (
          <section className={ui.panel}>
            <p className={ui.muted}>
              {room.daily.saved ? "Opening your results…" : "Saving your pie… If this takes a while, reload the page."}
            </p>
          </section>
        ) : (
          <Final room={room} you={you} isHost={isHost} send={send} />
        ))}

      {/* The room code and Leave room, out of the way at the bottom of the page. */}
      <div className={`${styles.bar} ${styles.roomFooter}`}>
        {room.daily ? (
          <span>
            Daily pie <span className={ui.digits}>#{room.daily.number}</span>
          </span>
        ) : room.phase === "lobby" ? (
          // The lobby shows the code big at the top already.
          <span />
        ) : (
          <span>
            Room <span className={`${ui.digits} ${ui.code}`}>{room.code}</span>
          </span>
        )}
        <SoundToggle />
        <LeaveRoom
          className={`${ui.btn} ${styles.leave}`}
          onLeave={exit}
          title={room.daily ? "Come back any time to finish this pie. Leaving in the middle of a category costs a heart." : undefined}
        >
          {room.daily ? "Leave" : "Leave room"}
        </LeaveRoom>
      </div>
    </div>
  );
}
