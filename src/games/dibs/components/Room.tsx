// A Dibs room on a phone or computer. The lobby, a round and what comes after it each have their own file beside this
// one; a TV's screens are in Tv.tsx.
import { useCallback, useEffect, useRef, useState } from "react";
import type { ClaimResult, JoinError, RoomView } from "../protocol";
import { MAX_PLAYERS, TIME_UP_MS } from "../settings";
import { useRoom } from "../lib/useRoom";
import { serverNow } from "../../../lib/rooms/clock";
import { statsChanged } from "../lib/api";
import { play } from "../../../lib/sound";
import Reconnecting from "../../../lib/ui/Reconnecting";
import Failed from "../../../lib/rooms/Failed";
import SoundToggle from "../../../lib/ui/SoundToggle";
import LeaveRoom from "../../../lib/rooms/LeaveRoom";
import { forgetLeftRoom, rememberLeftRoom } from "../../../lib/rooms/tickets";
import { useScrollToTopOn } from "../../../lib/rooms/useScrollToTopOn";
import { leaveRound } from "./Play";
import Reveal from "./Reveal";
import { useToast } from "./Words";
import ui from "../../../lib/ui/ui.module.css";
import { MovedNote, useFollowMove } from "../../../lib/rooms/GameSwitch";
import styles from "../Dibs.module.css";
import { Lobby } from "./Lobby";
import { AllWords, Over } from "./Over";
import { RevealOnTv } from "./RevealOnTv";
import { Round } from "./Round";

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
  /** Arrived from a room that switched to Dibs: who switched (see GameSwitch.tsx). */
  movedBy?: string;
}

/** A room with friends: the lobby, a round (everyone racing to call dibs on words), then the standings. */
export default function Room({ code, name, onExit, movedBy }: Props) {
  const [toast, showToast] = useToast();
  const latest = useRef<RoomView | null>(null);
  const onClaimed = useCallback(
    (claim: ClaimResult) => {
      if (claim.result === "taken") {
        play("alreadyFound");
        const by = latest.current?.players.find((p) => p.id === claim.by)?.name ?? "Someone";
        showToast(`Too slow! ${by} called dibs on {word}`, claim.word);
      }
    },
    [showToast],
  );
  const { room, you, status, error, pending, failed, send, leave, playHere, moved } = useRoom(code, name, onClaimed);
  // As the name you have now (you may have changed it in the lobby, or been given one).
  useFollowMove(moved, room?.players.find((p) => p.id === you)?.name ?? name);
  // "Ann switched to Dibs", until the first game starts.
  const [showMoved, setShowMoved] = useState(!!movedBy);
  if (showMoved && room && room.phase !== "lobby") setShowMoved(false);
  useEffect(() => {
    latest.current = room;
  }, [room]);
  useScrollToTopOn(room ? room.phase : null);
  // The end-of-round reveal plays once per round (a reload goes straight to the standings).
  const revealKey = room?.phase === "over" && room.grid ? `${room.code}:${room.grid.letters}:${room.claims.length}` : null;
  const [revealedKey, setRevealedKey] = useState<string | null>(null);
  // "All words" for this round, shown in the room (the words aren't kept anywhere else).
  const [wordsKey, setWordsKey] = useState<string | null>(null);
  const showWords = (open: boolean) => {
    setWordsKey(open ? revealKey : null);
    window.scrollTo(0, 0);
  };
  const markRevealed = useCallback(() => {
    if (!revealKey) return;
    rememberRevealed(revealKey);
    setRevealedKey(revealKey);
  }, [revealKey]);
  // Played already in this tab, the host skipped it (for everyone), or a TV has finished playing it (phones waiting for
  // it move on together, in step with it).
  const revealed =
    revealKey != null && (revealedKey === revealKey || wasRevealed(revealKey) || !!room?.revealSkipped || !!room?.revealDone);
  const showingReveal = !!room && room.phase === "over" && revealKey != null && !revealed && room.claims.length > 0;
  // A reveal that plays to the end finishes with the winner's sound. A skipped one ends early, so it plays here.
  const skipped = !!room?.revealSkipped;
  const wasShowingReveal = useRef(false);
  // (With a TV, the TV plays it.)
  const tv = !!room?.screens;
  useEffect(() => {
    if (wasShowingReveal.current && !showingReveal && skipped && !tv) play("winner");
    wasShowingReveal.current = showingReveal;
  }, [showingReveal, skipped, tv]);
  // When the clock runs out, the round stays on screen a moment with "Time's up!" over it (see Play), then what's next
  // fades in. The room has moved on by then (and dropped the deadline), so the round's last view is kept for it.
  // (Worked out while rendering, not in an effect, so the round stays on screen without a blink in between.)
  const [lastRound, setLastRound] = useState<RoomView | null>(null);
  const [ending, setEnding] = useState<RoomView | null>(null);
  if (room?.phase === "playing" && lastRound !== room) setLastRound(room);
  if (room && room.phase !== "playing" && lastRound) {
    setLastRound(null);
    // (A round that ended early, its clock cut short: time's up from now.)
    const end = lastRound.deadline && Math.min(lastRound.deadline, serverNow());
    if (room.phase === "over" && end && serverNow() < end + TIME_UP_MS) setEnding({ ...lastRound, deadline: end });
  }
  useEffect(() => {
    if (!ending?.deadline) return;
    const id = setTimeout(() => setEnding(null), Math.max(0, ending.deadline + TIME_UP_MS - serverNow()));
    return () => clearTimeout(id);
  }, [ending]);
  // A round's over: your games and places have changed, so the home page asks for them afresh.
  const over = room?.phase === "over";
  useEffect(() => {
    if (over) statsChanged();
  }, [over]);
  const inRoom = !!room;
  useEffect(() => {
    if (inRoom) forgetLeftRoom("dibs:left");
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
    if (room.phase === "playing") rememberLeftRoom("dibs:left", room.code);
    leave();
    leaveRound(onExit);
  };

  const round = room.phase === "playing" ? room : room.phase === "over" ? ending : null;
  // The host's Normal / Fast and Skip, for the reveal, here or on the TV.
  const revealControls = isHost
    ? {
        onSkip: () => send({ type: "skipReveal" }),
        onSpeed: (fast: boolean) => send({ type: "revealSpeed", fast }),
      }
    : {};
  return (
    <div className={`${styles.roomColumn} ${round ? styles.playScreen : ""}`}>
      <Failed failed={failed} />
      {status === "reconnecting" && <Reconnecting onLeave={exit} />}
      {status === "replaced" && <Reconnecting onLeave={exit} onPlayHere={playHere} />}
      {room.phase === "lobby" && showMoved && movedBy && movedBy !== room.players.find((p) => p.id === you)?.name && (
        <MovedNote by={movedBy} game="dibs" />
      )}
      {room.phase === "lobby" && <Lobby room={room} you={you} isHost={isHost} send={send} pending={pending} />}
      {round && <Round room={round} you={you} send={send} toast={toast} showToast={showToast} />}
      {room.phase === "over" &&
        !round &&
        (showingReveal && tv ? (
          <RevealOnTv key={revealKey} room={room} onDone={markRevealed} {...revealControls} />
        ) : showingReveal ? (
          <Reveal key={revealKey} room={room} onDone={markRevealed} {...revealControls} />
        ) : wordsKey != null && wordsKey === revealKey ? (
          <AllWords room={room} onBack={() => showWords(false)} />
        ) : (
          <Over room={room} you={you} send={send} onAllWords={() => showWords(true)} />
        ))}
      <div className={styles.roomFooter}>
        {room.phase === "lobby" ? (
          // The lobby shows the code big at the top already.
          <span />
        ) : (
          <span>
            Room <span className={styles.code}>{room.code}</span>
          </span>
        )}
        <SoundToggle />
        <LeaveRoom className={`${ui.btn} ${styles.leave}`} onLeave={exit} />
      </div>
    </div>
  );
}

/** Rounds whose reveal has played in this tab, so a reload goes straight to the standings. */
const REVEALED_KEY = "dibs:revealed";
function wasRevealed(key: string): boolean {
  try {
    return (JSON.parse(sessionStorage.getItem(REVEALED_KEY) ?? "[]") as string[]).includes(key);
  } catch {
    return false;
  }
}
function rememberRevealed(key: string): void {
  try {
    const seen = (JSON.parse(sessionStorage.getItem(REVEALED_KEY) ?? "[]") as string[]).slice(-9);
    sessionStorage.setItem(REVEALED_KEY, JSON.stringify([...seen, key]));
  } catch {
    // Blocked storage: a reload just plays the reveal again.
  }
}
