import { useEffect, useState, type ReactNode } from "react";
import { resolveQuestion } from "../generated";
import { MAX_PLAYERS, PLAYER_COLORS, TIMER_OPTIONS, type JoinError, type RoomView, type Settings } from "../protocol";
import { useNow, useRoom } from "../lib/useRoom";
import { useBallparkSounds, useTicks } from "../lib/useSounds";
import QuestionCard from "./QuestionCard";
import RevealPanel from "./RevealPanel";
import Standings from "./Standings";
import Medal, { medalPlaces } from "./Medal";
import { LOW_TIME_SHARE } from "./TimerBar";
import { RoundPicker } from "./Home";
import Reconnecting from "./Reconnecting";
import SoundToggle from "./SoundToggle";
import ui from "./ui.module.css";
import { useTap } from "../lib/useTap";
import { forgetLeftRoom, rememberLeftRoom } from "../../../lib/rooms/tickets";
import { useScrollToTopOn } from "../../../lib/rooms/useScrollToTopOn";
import { TvCard } from "../../../lib/rooms/tv/TvCard";
import { GameSwitch, MovedNote, useFollowMove } from "../../../lib/rooms/GameSwitch";
import styles from "./Room.module.css";

export const JOIN_ERROR_MESSAGES: Record<JoinError, string> = {
  no_room: "There's no room with that code. Check the code and try again.",
  room_full: `That room is full (${MAX_PLAYERS} players).`,
  game_in_progress: "That room's game has already started. Ask the host to let you know when the next one begins.",
  kicked: "The host removed you from the room.",
  finished: "You've already played this Daily.",
};

interface Props {
  code: string;
  name: string;
  /** Called when you leave, or when the server refuses or removes you (with why). */
  onExit: (message?: string) => void;
  /** A Daily: the day (like "2026-11-15") to play, alone, in your own room. */
  daily?: string;
  /** A Daily, once it's over and saved (or already finished before). */
  onFinished?: () => void;
  /** Arrived from a room that switched to this game: who switched (see GameSwitch.tsx). */
  movedBy?: string;
}

export default function Room({ code, name, onExit, daily, onFinished, movedBy }: Props) {
  const { room, you, status, error, send, sending, leave, playHere, moved } = useRoom(code, name, daily);
  // As the name you have now (you may have changed it in the lobby, or been given one).
  useFollowMove(moved, room?.players.find((p) => p.id === you)?.name ?? name);
  // "Ann switched to {game}", until the first game starts.
  const [showMoved, setShowMoved] = useState(!!movedBy);
  if (showMoved && room && room.phase !== "lobby") setShowMoved(false);
  useBallparkSounds(room, you);
  useScrollToTopOn(room ? `${room.phase}-${room.round}` : null);
  // Back in a room, so the home screen no longer needs to offer the one you left.
  const inRoom = !!room;
  useEffect(() => {
    if (inRoom) forgetLeftRoom("ballpark:left");
  }, [inRoom]);

  useEffect(() => {
    if (error === "finished" && onFinished) onFinished();
    else if (error) onExit(JOIN_ERROR_MESSAGES[error]);
  }, [error, onExit, onFinished]);

  // A Daily goes to its results page once the game's over and saved.
  const over = room?.phase === "finished" && !!room.daily?.saved;
  useEffect(() => {
    if (over) onFinished?.();
  }, [over, onFinished]);

  if (!room || !you) {
    return (
      <section className={ui.panel}>
        <p className={ui.muted}>
          {status === "closed" ? "Couldn't connect to the room." : daily ? "Getting your Daily ready…" : `Joining room ${code}…`}
        </p>
        {status === "closed" && (
          <button className={ui.btn} type="button" onClick={() => onExit()}>
            Back
          </button>
        )}
      </section>
    );
  }

  const me = room.players.find((p) => p.id === you);
  const isHost = !!me?.isHost;
  const midGame = room.phase === "question" || room.phase === "reveal";
  const exit = () => {
    if (midGame && !room.daily) rememberLeftRoom("ballpark:left", room.code);
    leave();
    onExit();
  };

  return (
    <div className={ui.stack}>
      {status === "reconnecting" && <Reconnecting onLeave={exit} />}
      {status === "replaced" && <Reconnecting onLeave={exit} onPlayHere={playHere} />}

      {room.phase === "lobby" && showMoved && movedBy && movedBy !== room.players.find((p) => p.id === you)?.name && (
        <MovedNote by={movedBy} game="ballpark" />
      )}
      {room.phase === "lobby" && <Lobby room={room} you={you} isHost={isHost} send={send} />}
      {room.phase === "question" && <QuestionPhase room={room} you={you} send={send} sending={sending} />}
      {room.phase === "reveal" && <RevealPhase room={room} you={you} isHost={isHost} send={send} />}
      {room.phase === "finished" &&
        (room.daily ? (
          <section className={ui.panel}>
            <p className={ui.muted}>
              {room.daily.saved ? "Opening your results…" : "Saving your Daily… If this takes a while, reload the page."}
            </p>
          </section>
        ) : (
          <Final room={room} you={you} isHost={isHost} send={send} />
        ))}

      {/* The room code and Leave room, out of the way at the bottom of the page. */}
      <div className={`${styles.bar} ${styles.roomFooter}`}>
        {room.daily ? (
          <span>
            Daily <span className={ui.digits}>#{room.daily.number}</span>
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
        <button
          className={`${ui.btn} ${styles.leave}`}
          type="button"
          onClick={exit}
          title={room.daily ? "Come back any time to finish this Daily. The question you leave keeps its clock." : undefined}
        >
          {room.daily ? "Leave" : "Leave room"}
        </button>
      </div>
    </div>
  );
}

interface PhaseProps {
  room: RoomView;
  you: string;
  isHost: boolean;
  send: ReturnType<typeof useRoom>["send"];
}

function Lobby({ room, you, isHost, send }: PhaseProps) {
  const [copied, setCopied] = useState(false);
  const link = `${location.origin}/ballpark?room=${room.code}`;
  const setSettings = (s: Partial<Settings>) => send({ type: "settings", settings: s });
  const host = room.players.find((p) => p.isHost);
  const startTap = useTap(() => send({ type: "start" }));

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <>
      <GameSwitch
        current="ballpark"
        isHost={isHost}
        tv={room.screens > 0}
        titleClass={ui.label}
        name={
          <>
            Ball<span className={styles.logoAccent}>park</span>
          </>
        }
        onSwitch={(game) => send({ type: "switchGame", game })}
      />
      <section className={`${ui.panel} ${styles.lobby}`}>
        <span className={ui.label}>Room code</span>
        <p className={`${styles.bigCode} ${ui.digits}`}>{room.code}</p>
        <p className={ui.muted}>
          Friends can join with this code on Yak Pack's home page, or with this link: <span className={styles.link}>{link}</span>{" "}
          <button className={`${ui.btn} ${styles.copy}`} type="button" onClick={copy}>
            {copied ? "Copied" : "Copy link"}
          </button>
        </p>
        {!room.daily && <TvCard screens={room.screens} isHost={isHost} onDrop={() => send({ type: "dropScreens" })} />}
      </section>

      <Standings
        players={room.players}
        you={you}
        title={`Players: ${room.players.length} of ${MAX_PLAYERS}`}
        lobby
        onKick={isHost ? (playerId) => send({ type: "kick", playerId }) : undefined}
        onRename={room.daily ? undefined : (name) => send({ type: "rename", name })}
      />

      <section className={ui.panel}>
        <div className={styles.settings}>
          <div>
            <span className={ui.label}>Questions</span>
            <RoundPicker value={room.settings.rounds} disabled={!isHost} onChange={(rounds) => setSettings({ rounds })} />
          </div>
          <div>
            <span className={ui.label}>Time per question</span>
            <div className={ui.seg} role="group" aria-label="Time per question">
              {TIMER_OPTIONS.map((t) => (
                <button
                  key={t}
                  type="button"
                  aria-label={t ? undefined : "Unlimited"}
                  aria-pressed={room.settings.timer === t}
                  disabled={!isHost}
                  onClick={() => setSettings({ timer: t })}
                >
                  {t ? `${t}s` : <span className={ui.inf}>∞</span>}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className={styles.startRow}>
          {isHost ? (
            <>
              <button className={`${ui.btn} ${ui.primary} ${ui.desktopAction}`} type="button" onClick={() => send({ type: "start" })}>
                Start game
              </button>
              {room.players.length < 2 && <span className={ui.muted}>Start solo or wait for friends.</span>}
            </>
          ) : (
            <span className={ui.muted}>Waiting for {host?.name ?? "the host"} to start the game…</span>
          )}
        </div>
      </section>
      {isHost && (
        <ActionBar>
          <button className={`${ui.btn} ${ui.primary}`} type="button" {...startTap}>
            Start game
          </button>
        </ActionBar>
      )}
    </>
  );
}

/**
 * Phones only: the screen's main button, pinned to the bottom of the screen while you scroll. It's a
 * direct child of the room's column, so `position: sticky` keeps it at the bottom for the whole page.
 * (Not `position: fixed`: on iPhones, fixed buttons can stop responding to taps after the keyboard closes.)
 */
function ActionBar({ children }: { children: ReactNode }) {
  return <div className={ui.actionBar}>{children}</div>;
}

/** "3 of 5 locked in · Waiting on Bob, Dee", over a bar with a piece per player that fills in their colour. */
function LockedIn({ players }: { players: RoomView["players"] }) {
  const here = players.filter((p) => p.connected);
  const waiting = here.filter((p) => !p.answered).map((p) => p.name);
  if (waiting.length === 0) return null;
  // At most two names, so it fits on one line on a phone.
  const names = waiting.length <= 2 ? waiting.join(", ") : `${waiting.slice(0, 2).join(", ")} +${waiting.length - 2}`;
  return (
    <div className={styles.lockedIn}>
      <p className={styles.lockedInHead}>
        <span>
          <b>
            {here.length - waiting.length} of {here.length}
          </b>{" "}
          locked in
        </span>
        <span className={styles.lockedInNames}>Waiting on {names}</span>
      </p>
      <div className={styles.lockedInBar} aria-hidden="true">
        {here.map((p) => (
          <i key={p.id} style={p.answered ? { background: PLAYER_COLORS[p.color % PLAYER_COLORS.length] } : undefined} />
        ))}
      </div>
    </div>
  );
}

function QuestionPhase({ room, you, send, sending }: Omit<PhaseProps, "isHost"> & { sending: boolean }) {
  const question = room.question!;
  const now = useNow(room.deadline != null);
  const secondsLeft = room.deadline ? Math.max(0, Math.ceil((room.deadline - now) / 1000)) : null;
  const lowSeconds = Math.ceil(room.settings.timer * LOW_TIME_SHARE);
  useTicks(secondsLeft, (room.yourGuess ?? room.yourPick) == null && secondsLeft != null && secondsLeft <= lowSeconds);

  return (
    <>
      <QuestionCard
        key={`${room.round}-${question.id}`}
        question={question}
        round={room.round}
        totalRounds={room.totalRounds}
        lockedGuess={room.yourGuess}
        busy={sending}
        lockedPick={room.yourPick}
        onGuess={(value) => send({ type: "guess", value })}
        onPick={(pick) => send({ type: "guess", pick })}
        timer={room.deadline && room.settings.timer ? { deadline: room.deadline, totalSeconds: room.settings.timer } : null}
        aside={
          secondsLeft != null && (
            <span className={`${styles.timer} ${secondsLeft <= lowSeconds ? styles.timerLow : ""}`}>
              <span className={ui.digits}>{secondsLeft}</span>s left
            </span>
          )
        }
      >
        {room.yourGuess != null && <LockedIn players={room.players} />}
      </QuestionCard>
      {/* A Daily is played alone, so it has no scoreboard. */}
      {!room.daily && (
        <div className={styles.desktopOnly}>
          <Standings players={room.players} you={you} showAnswered outOf={room.round * 100} />
        </div>
      )}
    </>
  );
}

function RevealPhase({ room, you, isHost, send }: PhaseProps) {
  const reveal = room.reveal!;
  const question = room.question!;
  const q = resolveQuestion(question.id);
  const last = room.round + 1 >= room.totalRounds;
  const host = room.players.find((p) => p.isHost);
  // After clicking, spin until the next question arrives (which replaces this whole view). If nothing comes
  // back, for example because the connection dropped, let the host try again after a few seconds.
  const [moving, setMoving] = useState(false);
  useEffect(() => {
    if (!moving) return;
    const t = setTimeout(() => setMoving(false), 5000);
    return () => clearTimeout(t);
  }, [moving]);
  const nextTap = useTap(() => {
    if (moving) return;
    setMoving(true);
    send({ type: "next" });
  });
  // Shown in the answer panel on desktop, and in the bottom bar on phones.
  const nextButton = (autoFocus: boolean) => (
    <button
      className={`${ui.btn} ${ui.primary} ${ui.busyBtn}`}
      type="button"
      autoFocus={autoFocus}
      disabled={moving}
      aria-busy={moving}
      {...nextTap}
    >
      {moving && <span className={ui.spinner} aria-hidden="true" />}
      {last ? (room.daily ? "See your results" : "See final results") : "Next question"}
    </button>
  );

  return (
    <>
      <RevealPanel
        prompt={question.prompt}
        unit={question.unit}
        countLabel={q?.countLabel ?? question.countLabel}
        answer={reveal.answer}
        answerText={reveal.answerText}
        explanation={reveal.explanation}
        source={reveal.source}
        pickKind={question.pick}
        round={room.round}
        totalRounds={room.totalRounds}
        celebrate={reveal.results.some((r) => r.playerId === you && r.points === 100)}
        outOf={(room.round + 1) * 100}
        rows={room.players.map((p) => {
          // Everyone in the room gets a row, so the table is the full scoreboard.
          const r = reveal.results.find((x) => x.playerId === p.id);
          return {
            id: p.id,
            name: p.name,
            guess: r?.guess ?? null,
            pick: r?.pick,
            points: r?.points ?? 0,
            total: p.score,
            isYou: p.id === you,
          };
        })}
        actions={
          isHost ? (
            <span className={ui.desktopAction}>{nextButton(true)}</span>
          ) : (
            <span className={ui.muted}>Waiting for {host?.name ?? "the host"} to continue…</span>
          )
        }
      />
      {isHost && <ActionBar>{nextButton(false)}</ActionBar>}
    </>
  );
}

function Final({ room, you, isHost, send }: PhaseProps) {
  const sorted = [...room.players].sort((a, b) => b.score - a.score);
  const top = sorted[0]?.score ?? 0;
  const winners = sorted.filter((p) => p.score === top);
  const places = medalPlaces(sorted.map((p) => p.score));
  const yourPlace = places[sorted.findIndex((p) => p.id === you)];

  return (
    <>
      <section className={`${ui.panel} ${styles.final}`}>
        <span className={ui.label}>Final score</span>
        {yourPlace && (
          <div className={styles.yourMedal}>
            <Medal place={yourPlace} size={64} />
          </div>
        )}
        <h2 className={styles.winner}>
          {winners.length > 1 ? "It's a tie!" : winners[0]?.id === you ? "You win!" : `${winners[0]?.name} wins!`}
        </h2>
        <p className={ui.muted}>
          {/* "You win!" already says who, so just the score; otherwise the winners' names too. */}
          {winners.length === 1 && winners[0]?.id === you ? "" : `${winners.map((w) => w.name).join(" & ")} with `}
          <span className={ui.digits}>{top}</span> points.
        </p>
        <div className={ui.row}>
          {isHost ? (
            // Play again starts another game straight away, with the same settings; Change settings goes back to the lobby.
            <>
              <button className={`${ui.btn} ${ui.primary}`} type="button" onClick={() => send({ type: "start" })}>
                Play again
              </button>
              <button className={ui.btn} type="button" onClick={() => send({ type: "playAgain" })}>
                Change settings
              </button>
            </>
          ) : (
            <span className={ui.muted}>The host can start another game.</span>
          )}
        </div>
      </section>
      <Standings players={room.players} you={you} title="Final standings" medals />
    </>
  );
}
