import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { LISTS } from "../lists";
import { compactText } from "../match";
import {
  LIVES_OPTIONS,
  MAX_PLAYERS,
  PLAYER_COLORS,
  RACE_TIMER_OPTIONS,
  ROUND_OPTIONS,
  TIMER_OPTIONS,
  type JoinError,
  type PublicPlayer,
  type RoomView,
  type Settings,
  type TurnLogEntry,
} from "../protocol";
import { useNow, useRoom } from "../lib/useRoom";
import { useCountdown, useSliceMusic, useSliceSounds, useTicks } from "../lib/useSounds";
import Countdown from "./Countdown";
import { useTap } from "../../ballpark/lib/useTap";
import OptionPicker from "../../ballpark/components/OptionPicker";
import BusyButton from "../../ballpark/components/BusyButton";
import TimerBar, { LOW_TIME_SHARE } from "../../ballpark/components/TimerBar";
import Medal, { medalPlaces } from "../../ballpark/components/Medal";
import Hearts, { HeartLossBurst } from "./Hearts";
import Pie, { AnswerList, MissChips, PlayAnswers } from "./Pie";
import VoteButtons from "./VoteButtons";
import Reconnecting from "../../ballpark/components/Reconnecting";
import SoundToggle from "../../ballpark/components/SoundToggle";
import { forgetLeftRoom, rememberLeftRoom } from "../../../lib/rooms/tickets";
import { useScrollToTopOn } from "../../../lib/rooms/useScrollToTopOn";
import ui from "../../ballpark/components/ui.module.css";
import styles from "./Slice.module.css";
import { TvCard, TvIcon } from "../../../lib/rooms/tv/TvCard";
import { GameSwitch, MovedNote, useFollowMove } from "../../../lib/rooms/GameSwitch";
import YourName, { RemovePlayer } from "../../../lib/rooms/YourName";

const JOIN_ERROR_MESSAGES: Record<JoinError, string> = {
  no_room: "There's no room with that code. Check the code and try again.",
  room_full: `That room is full (${MAX_PLAYERS} players).`,
  game_in_progress: "That room's game has already started. Ask the host to let you know when the next one begins.",
  kicked: "The host removed you from the room.",
  finished: "You've already finished this pie.",
};

type Send = ReturnType<typeof useRoom>["send"];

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
  // A daily pie has music while it's played (not a room with friends, where every phone would play it at once).
  useSliceMusic(room, count, !!room?.daily && (room.phase === "turns" || room.phase === "reveal"));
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
        <button
          className={`${ui.btn} ${styles.leave}`}
          type="button"
          onClick={exit}
          title={room.daily ? "Come back any time to finish this pie. Leaving in the middle of a category costs a heart." : undefined}
        >
          {room.daily ? "Leave" : "Leave room"}
        </button>
      </div>
    </div>
  );
}

/** Phones only: the screen's main button, kept at the bottom of the screen (see ui.module.css .actionBar). */
function ActionBar({ children }: { children: ReactNode }) {
  return <div className={ui.actionBar}>{children}</div>;
}

export const dot = (p: PublicPlayer | undefined) => (
  <span className={styles.dot} style={{ background: p ? PLAYER_COLORS[p.color % PLAYER_COLORS.length] : undefined }} aria-hidden="true" />
);

// ── Lobby ─────────────────────────────────────────────────────────────────

function Lobby({ room, you, isHost, send }: { room: RoomView; you: string; isHost: boolean; send: Send }) {
  const [copied, setCopied] = useState(false);
  const link = `${location.origin}/slice?room=${room.code}`;
  const host = room.players.find((p) => p.isHost);
  const setSettings = (s: Partial<Settings>) => send({ type: "settings", settings: s });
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
        current="slice"
        isHost={isHost}
        tv={room.screens > 0}
        titleClass={styles.playersTitle}
        onSwitch={(game) => send({ type: "switchGame", game })}
      />
      <section className={ui.panel}>
        <span className={`${ui.label} ${styles.plainLabel}`}>Room code</span>
        <p className={`${styles.bigCode} ${ui.digits}`}>{room.code}</p>
        <p className={`${ui.muted} ${styles.flush}`}>
          Friends can join with this code on Yak Pack's home page, or with this link: <span className={styles.link}>{link}</span>{" "}
          <button className={`${ui.btn} ${styles.small}`} type="button" onClick={copy}>
            {copied ? "Copied" : "Copy link"}
          </button>
        </p>
      </section>

      <section className={ui.panel}>
        <h3 className={styles.playersTitle}>
          Players{" "}
          <span className={styles.playersCount}>
            {room.players.length} of {MAX_PLAYERS}
          </span>
        </h3>
        <ul className={styles.players}>
          {room.players.map((p) => (
            <li key={p.id} className={`${styles.player} ${p.id === you ? styles.you : ""} ${p.connected ? "" : styles.away}`}>
              {dot(p)}
              {p.id === you ? (
                <YourName
                  name={p.name}
                  nameClass={styles.playerName}
                  tags={
                    <>
                      {p.isHost && <span className={styles.tag}>Host</span>}
                      <span className={styles.tag}>You</span>
                    </>
                  }
                  others={room.players.filter((o) => o.id !== you).map((o) => o.name)}
                  onRename={(name) => send({ type: "rename", name })}
                />
              ) : (
                <span className={styles.playerName}>
                  {p.name}
                  {p.isHost && <span className={styles.tag}>Host</span>}
                  {!p.connected && <span className={styles.tag}>Away</span>}
                </span>
              )}
              {isHost && p.id !== you && <RemovePlayer name={p.name} onRemove={() => send({ type: "kick", playerId: p.id })} />}
            </li>
          ))}
        </ul>
        <TvCard screens={room.screens} isHost={isHost} onDrop={() => send({ type: "dropScreens" })} />
      </section>

      <section className={ui.panel}>
        <div>
          <span className={`${ui.label} ${styles.plainLabel}`}>Mode</span>
          <div className={styles.modes} role="group" aria-label="Mode">
            {(
              [
                ["turns", "Take turns", "One at a time."],
                ["race", "Race", "All at once."],
              ] as const
            ).map(([mode, title, line]) => (
              <button
                key={mode}
                type="button"
                className={styles.mode}
                aria-pressed={room.settings.mode === mode}
                disabled={!isHost}
                onClick={() => setSettings({ mode })}
              >
                <strong>{title}</strong>
                <span>{line}</span>
              </button>
            ))}
          </div>
        </div>
        <div className={styles.settings}>
          <div>
            <span className={`${ui.label} ${styles.plainLabel}`}>Categories</span>
            <div className={ui.seg} role="group" aria-label="Number of categories">
              {ROUND_OPTIONS.map((r) => (
                <button
                  key={r}
                  type="button"
                  aria-pressed={room.settings.rounds === r}
                  // Can't play more categories than there are.
                  disabled={!isHost || r > room.categoryCount}
                  onClick={() => setSettings({ rounds: r })}
                >
                  {r}
                </button>
              ))}
            </div>
            {ROUND_OPTIONS.some((r) => r > room.categoryCount) && (
              <p className={styles.hint}>{room.categoryCount} categories so far, so longer games are coming soon.</p>
            )}
          </div>
          <div>
            <span className={`${ui.label} ${styles.plainLabel}`}>Hearts per category</span>
            <div className={ui.seg} role="group" aria-label="Hearts per category">
              {LIVES_OPTIONS.map((n) => (
                <button
                  key={n}
                  type="button"
                  aria-pressed={room.settings.lives === n}
                  disabled={!isHost}
                  onClick={() => setSettings({ lives: n })}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>
          {room.settings.mode === "race" ? (
            <div>
              <span className={`${ui.label} ${styles.plainLabel}`}>Time per category</span>
              <div className={ui.seg} role="group" aria-label="Time per category">
                {RACE_TIMER_OPTIONS.map((t) => (
                  <button
                    key={t}
                    type="button"
                    aria-pressed={room.settings.raceTimer === t}
                    disabled={!isHost}
                    onClick={() => setSettings({ raceTimer: t })}
                  >
                    {t < 120 ? `${t}s` : `${t / 60}m`}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div>
              <span className={`${ui.label} ${styles.plainLabel}`}>Time per turn</span>
              <div className={ui.seg} role="group" aria-label="Time per turn">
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
          )}
        </div>
        <div className={styles.startRow}>
          {isHost ? (
            <>
              <button className={`${ui.btn} ${ui.primary} ${ui.desktopAction}`} type="button" {...startTap}>
                Start game
              </button>
              {room.players.length < 2 && <span className={ui.muted}>Start alone, or wait for friends.</span>}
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

// ── A category in play ───────────────────────────────────────────────────

export function describe(entry: TurnLogEntry, name: string | null): ReactNode {
  // With a name, "Ann: India +33"; playing alone, just "India +33".
  const who = name ? <strong>{name}</strong> : null;
  const what = (text: string) =>
    who ? (
      <>
        {who}: {text}
      </>
    ) : (
      <strong>{text}</strong>
    );
  if (entry.result === "right") {
    return (
      <>
        {what(entry.label)} <span className={styles.plus}>+{entry.points}</span>
      </>
    );
  }
  const lifeLost = <span className={styles.lifeLost}>−1♥</span>;
  if (entry.result === "wrong") {
    return (
      <>
        {what(entry.label)} <span className={styles.cross}>✗</span> {lifeLost}
      </>
    );
  }
  return (
    <>
      {what(who ? "time's up" : "Time's up")} {lifeLost}
    </>
  );
}

function Turns({
  room,
  you,
  isHost,
  send,
  notice,
  sending,
}: {
  room: RoomView;
  you: string;
  isHost: boolean;
  send: Send;
  notice: { message: string; at: number } | null;
  sending: boolean;
}) {
  const category = room.category!;
  const misses = wrongGuesses(room.log);
  // A race: no turns, everyone with hearts left guesses at once, and the clock is the whole category's.
  const race = room.settings.mode === "race" && !room.daily;
  const clockSeconds = race ? room.settings.raceTimer : room.settings.timer;
  const now = useNow(room.deadline != null);
  const secondsLeft = room.deadline ? Math.max(0, Math.ceil((room.deadline - now) / 1000)) : null;
  const timeLow = secondsLeft != null && secondsLeft <= Math.ceil(clockSeconds * LOW_TIME_SHARE);
  const byId = new Map(room.players.map((p) => [p.id, p]));
  const turnPlayer = room.turn ? byId.get(room.turn) : undefined;
  const inGame = room.order.includes(you);
  // Whether your guess box is open: on your turn, or in a race while you have hearts left.
  const myTurn = race ? inGame && (room.lives[you] ?? 0) > 0 : room.turn === you;
  // Playing alone, including the Daily pie: no names on guesses, no "Your turn", no scoreboard.
  const solo = room.players.length === 1;
  // With a TV showing the room, it has the pie, the answers, the scoreboard and the ticking clock.
  const tv = room.screens > 0;
  useTicks(secondsLeft, myTurn && !tv);
  const wrongIds = new Set(room.wrongIds);
  const last = room.log[room.log.length - 1];
  const totalLives = room.settings.lives;
  const livesOf = (id: string) => room.lives[id] ?? 0;
  const myLives = livesOf(you);
  // Who just ran out of lives (to say so).
  const justOut = last && last.result !== "right" && livesOf(last.playerId) === 0 ? last.playerId : null;
  const foundIds = new Set(category.answers.map((a) => a.id));
  const list = category.list ? LISTS[category.list] : null;
  // Whether you guess again straight away: in a race, or playing alone (the Daily too). Then the box keeps the focus
  // (and a phone's keyboard) after each guess, so you can carry on typing without tapping it again.
  const keepTyping = race || solo;
  // Send a guess. Taking turns on a phone, also close the keyboard and go back to the top of the page, as the turn
  // moves on.
  const guess = (msg: Parameters<Send>[0]) => {
    send(msg);
    if (keepTyping || !window.matchMedia("(max-width: 680px)").matches) return;
    (document.activeElement as HTMLElement | null)?.blur();
    setTimeout(() => window.scrollTo({ top: 0, behavior: "smooth" }), 60);
  };
  // Show the server's "already been guessed" message for a few seconds.
  const showNotice = notice && Date.now() - notice.at < 5000 ? notice.message : null;
  // Someone named it first (a race): who, for "Bob got Texas first."
  const finderOf = (found: { foundBy?: string } | undefined) => {
    const finder = found?.foundBy ? byId.get(found.foundBy) : undefined;
    return race && finder && finder.id !== you ? finder.name : null;
  };
  const takenMessage = (name: string, found: { foundBy?: string } | undefined) => {
    const finder = finderOf(found);
    return finder ? `${finder} got ${name} first.` : `${name} has already been guessed.`;
  };
  // The guess box starts again empty each turn. In a race or alone it stays put (with the keyboard open) and empties
  // itself.
  const boxKey = keepTyping ? `${room.round}` : `${room.round}-${room.log.length}`;
  // When the turn last came to you or left you, so a notice from your turn isn't shown again once it's over.
  const [turnSince, setTurnSince] = useState({ mine: myTurn, at: 0 });
  if (turnSince.mine !== myTurn) setTurnSince({ mine: myTurn, at: Date.now() });
  const lateNotice = !myTurn && notice && notice.at >= turnSince.at ? showNotice : null;

  // The latest guess, highlighted in the answers (or the wrong guesses) until the next one.
  const newest = {
    answer: last?.result === "right" ? category.answers.find((a) => a.label === last.label)?.id : undefined,
    miss: last?.result === "wrong" ? last.label : undefined,
  };
  // With a TV, the latest guess pops up under the guess box for a couple of seconds.
  const toast = (
    <>
      {/* A message for you that came after your turn ended (like a guess that arrived too late). */}
      {lateNotice ? (
        <p key={`notice-${notice!.at}`} className={`${styles.toast} ${styles.toastWrong}`}>
          {lateNotice}
        </p>
      ) : last ? (
        <p
          key={`${room.round}-${room.log.length}`}
          className={`${styles.toast} ${last.result === "right" ? styles.toastRight : styles.toastWrong}`}
        >
          {/* Playing alone, every guess is yours, so no name. */}
          {describe(last, solo ? null : last.playerId === you ? "You" : (byId.get(last.playerId)?.name ?? "Someone"))}
          {justOut && <span className={styles.outNote}> · out</span>}
        </p>
      ) : room.skipped ? (
        <p key={`skip-${room.skipped}`} className={styles.toast}>
          New category
        </p>
      ) : null}
    </>
  );

  return (
    <>
      <section className={ui.panel}>
        <div className={styles.meta}>
          <span className={styles.metaLeft}>
            <span aria-label={`Category ${room.round + 1} of ${room.totalRounds}`}>
              <span className={styles.wideOnly}>Category </span>
              <span className={ui.digits}>{room.round + 1}</span>
              <span className={styles.wideOnly}> of </span>
              <span className={styles.narrowOnly}>/</span>
              {room.totalRounds}
            </span>
            {isHost && room.canSkip && <SkipCategory send={send} />}
            {room.daily && (
              <span className={styles.dailyTotal}>
                <span className={ui.digits}>{room.players.find((p) => p.id === you)?.score ?? 0}</span> pts
              </span>
            )}
          </span>
          <span className={styles.metaRight}>{inGame && <Hearts left={myLives} total={totalLives} size="medium" />}</span>
        </div>
        <h2 className={`${styles.categoryTitle} ${styles.playTitle}`}>{category.title}</h2>
        {category.note && <p className={styles.note}>{category.note}</p>}

        {/*
          On wide screens the guess box and answers are on the left, with the pie on the right. On phones the big pie
          goes, and a small one sits beside the answers, under the guess box (Slice.module.css .pieGridPlay).
        */}
        <div className={`${styles.pieGrid} ${styles.pieGridPlay} ${tv ? styles.pieGridTv : ""}`}>
          {tv ? (
            <div className={styles.tvSpot} aria-live="polite">
              <p className={styles.onTv}>
                <TvIcon /> The pie's on the TV
              </p>
              {toast}
            </div>
          ) : (
            <div className={styles.pieSpot}>
              <Pie answers={category.answers} remaining={category.remaining} players={room.players} />
            </div>
          )}

          {/*
            The guess box is always there, hidden while it's someone else's turn, with "… is guessing" on top of it.
            That way the box is the same size on every turn and nothing below it jumps when the turn changes.
            Playing alone it's always your turn, so it's a plain box without "Your turn".
          */}
          <div className={`${styles.turnBox} ${solo || race ? styles.turnBoxSolo : ""}`}>
            <div className={styles.turnStack}>
              <div className={`${styles.turnLayer} ${myTurn ? "" : styles.hiddenLayer}`} inert={!myTurn}>
                {!solo && !race && <p className={styles.yourTurn}>Your turn</p>}
                {list ? (
                  <OptionPicker
                    key={boxKey}
                    hints
                    errorClassName={styles.bubble}
                    list={list}
                    submitLabel="Guess"
                    hideLabel
                    inline
                    check={(id) => {
                      const name = list.options.find((o) => o.id === id)?.name;
                      if (foundIds.has(id))
                        return takenMessage(
                          name ?? "",
                          category.answers.find((a) => a.id === id),
                        );
                      if (wrongIds.has(id)) return `${name} has already been guessed.`;
                      return null;
                    }}
                    busy={sending && !race}
                    onPick={(pick) => guess({ type: "guess", pick })}
                  />
                ) : (
                  <FreeGuess
                    key={boxKey}
                    keepFocus={keepTyping}
                    busy={sending && !race}
                    check={(text) => {
                      const key = compactText(text);
                      if (!key) return "Type an answer first.";
                      const found = category.answers.find((a) => compactText(a.label) === key);
                      if (found) return takenMessage(text.trim(), found);
                      if (wrongIds.has(key)) return `${text.trim()} has already been guessed.`;
                      return null;
                    }}
                    onGuess={(text) => guess({ type: "guess", text })}
                  />
                )}
                {myTurn && showNotice && <p className={`${ui.error} ${styles.bubble}`}>{showNotice}</p>}
              </div>
              {!myTurn && race && (
                <div className={`${styles.turnLayer} ${styles.waitLayer}`}>
                  <p className={styles.outBox}>
                    {inGame ? "You're out for this category. Watch the others race." : "Watch the others race."}
                  </p>
                </div>
              )}
              {!myTurn && !race && (
                <div className={`${styles.turnLayer} ${styles.waitLayer}`}>
                  <p className={styles.waiting}>
                    {dot(turnPlayer)}
                    <span>
                      <strong>{turnPlayer?.name ?? "Someone"}</strong> is guessing…
                    </span>
                    {turnPlayer && <Hearts left={livesOf(turnPlayer.id)} total={totalLives} />}
                  </p>
                </div>
              )}
            </div>
            {/* A message for you that came after your turn ended (like a guess that arrived too late). */}
            {!tv && lateNotice && <p className={`${ui.error} ${styles.bubble}`}>{lateNotice}</p>}
            {/*
              The only timer, right under the guess box: on a phone the keyboard would push one at the top off screen.
            */}
            {room.deadline && clockSeconds ? (
              <div className={styles.clock}>
                <TimerBar deadline={room.deadline} totalSeconds={clockSeconds} />
                <span className={`${styles.clockSecs} ${timeLow ? styles.timerLow : ""}`}>
                  <span className={ui.digits}>{secondsLeft}</span>s
                </span>
              </div>
            ) : null}
          </div>

          {!tv && (
            <>
              <div className={styles.playList}>
                <PlayAnswers answers={category.answers} remaining={category.remaining} players={room.players} newest={newest.answer} />
              </div>
              {misses.length > 0 && (
                <div className={styles.playMisses}>
                  <MissChips misses={misses} newest={newest.miss} />
                </div>
              )}
            </>
          )}
        </div>
      </section>

      {/* Playing alone (or the Daily pie), the top bar's hearts already say it all. With a TV, it has the scoreboard. */}
      {solo || tv ? null : <TurnOrder room={room} you={you} />}
    </>
  );
}

/**
 * The host's New category button, next to the category count: one tap swaps the category for one this game
 * hasn't used. Points already found in the swapped-out category don't count.
 */
function SkipCategory({ send }: { send: Send }) {
  const skip = useTap(() => send({ type: "skip" }));
  return (
    <button className={`${ui.btn} ${styles.skip}`} type="button" aria-label="New category" title="New category" {...skip}>
      <svg viewBox="0 0 24 24" aria-hidden="true" className={styles.skipIcon}>
        <path d="M4 9h13l-3.5-3.5M20 15H7l3.5 3.5" />
      </svg>
      New category
    </button>
  );
}

/** Everyone in turn order: who's guessing, and points so far. */
function TurnOrder({ room, you }: { room: RoomView; you: string }) {
  const byId = new Map(room.players.map((p) => [p.id, p]));
  const order = room.order.map((id) => byId.get(id)).filter((p): p is PublicPlayer => !!p);
  return (
    <section className={ui.panel}>
      <div className={styles.boardHead}>
        <h3 className={styles.panelLabel}>Scoreboard</h3>
        <span className={styles.panelLabel}>Points</span>
      </div>
      <ol className={styles.players}>
        {order.map((p) => {
          const turn = room.turn === p.id;
          const pts = room.roundPoints[p.id] ?? 0;
          const lives = room.lives[p.id] ?? 0;
          return (
            <li
              key={p.id}
              className={`${styles.player} ${turn ? styles.current : ""} ${p.connected ? "" : styles.away} ${lives === 0 ? styles.outPlayer : ""}`}
            >
              {dot(p)}
              <span className={styles.playerName}>
                {p.name}
                {p.id === you && <span className={styles.tag}>You</span>}
                {!p.connected && <span className={styles.tag}>Away</span>}
                {lives === 0 && <span className={`${styles.tag} ${styles.outTag}`}>Out</span>}
              </span>
              <span className={styles.status}>{turn ? "Guessing" : ""}</span>
              <Hearts left={lives} total={room.settings.lives} />
              <span className={styles.roundPts}>{pts ? `+${pts}` : ""}</span>
              <span className={`${styles.total} ${ui.digits}`}>{p.score}</span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

// ── Category over ────────────────────────────────────────────────────────

function Reveal({ room, you, isHost, send }: { room: RoomView; you: string; isHost: boolean; send: Send }) {
  const category = room.category!;
  const last = room.round + 1 >= room.totalRounds;
  const host = room.players.find((p) => p.isHost);
  const nobody = category.answers.filter((a) => !a.foundBy).length;
  // After tapping, spin until the next category arrives; let the host try again if nothing comes back.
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
  const nextButton = (
    <button className={`${ui.btn} ${ui.primary} ${ui.busyBtn}`} type="button" disabled={moving} aria-busy={moving} {...nextTap}>
      {moving && <span className={ui.spinner} aria-hidden="true" />}
      {last ? (room.daily ? "See your results" : "See final results") : "Next category"}
    </button>
  );
  const ranked = [...room.players].sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
  // With a TV showing the room, it has the whole pie and the scoreboard: here, just how you did.
  const tv = room.screens > 0;

  return (
    <>
      <section className={ui.panel}>
        <div className={styles.meta}>
          <span aria-label={`Category ${room.round + 1} of ${room.totalRounds}, done`}>
            <span className={styles.wideOnly}>Category </span>
            <span className={ui.digits}>{room.round + 1}</span>
            <span className={styles.wideOnly}> of </span>
            <span className={styles.narrowOnly}>/</span>
            {room.totalRounds} · Done
          </span>
        </div>
        <div className={`${styles.over} ${nobody === 0 ? styles.overAll : ""}`} role="status">
          <p className={styles.overTitle}>{nobody === 0 ? "Every slice found!" : "Category over"}</p>
          {nobody > 0 && (
            <p className={styles.overWhy}>
              {room.daily
                ? "You're out of hearts."
                : room.order.some((id) => (room.lives[id] ?? 0) > 0)
                  ? "Time's up."
                  : "Everyone's out of lives."}
            </p>
          )}
        </div>
        <div className={styles.titleRow}>
          <h2 className={styles.categoryTitle}>{category.title}</h2>
          <VoteButtons categoryId={category.id} />
        </div>
        {tv ? (
          <p className={styles.onTv}>
            <TvIcon /> The whole pie's on the TV
          </p>
        ) : (
          <>
            <div className={styles.pieGrid}>
              <Pie answers={category.answers} remaining={0} players={room.players} revealed />
              <AnswerList answers={category.answers} remaining={0} players={room.players} revealed />
            </div>
            <p className={styles.source}>
              {category.measure} · Source:{" "}
              <a href={category.source.url} target="_blank" rel="noreferrer">
                {category.source.label}
              </a>
            </p>
          </>
        )}
        <div className={ui.row}>
          {isHost ? (
            <span className={ui.desktopAction}>{nextButton}</span>
          ) : (
            <span className={ui.muted}>Waiting for {host?.name ?? "the host"} to continue…</span>
          )}
        </div>
      </section>

      {room.daily || tv ? (
        <section className={ui.panel}>
          <p className={styles.dailyReveal}>
            <span>
              <span className={ui.digits}>+{room.roundPoints[you] ?? 0}</span> this category
            </span>
            <span>
              <span className={ui.digits}>{room.players.find((p) => p.id === you)?.score ?? 0}</span> total
            </span>
          </p>
        </section>
      ) : (
        <section className={ui.panel}>
          <div className={styles.boardHead}>
            <h3 className={styles.panelLabel}>Scoreboard</h3>
            <span className={styles.panelLabel}>Points</span>
          </div>
          <ol className={styles.players}>
            {ranked.map((p) => (
              <li key={p.id} className={`${styles.player} ${p.id === you ? styles.you : ""}`}>
                <span className={styles.rank}>{1 + ranked.filter((o) => o.score > p.score).length}</span>
                {dot(p)}
                <span className={styles.playerName}>{p.name}</span>
                <span className={styles.roundPts}>{room.roundPoints[p.id] ? `+${room.roundPoints[p.id]}` : ""}</span>
                <span className={`${styles.total} ${ui.digits}`}>{p.score}</span>
              </li>
            ))}
          </ol>
        </section>
      )}
      {isHost && <ActionBar>{nextButton}</ActionBar>}
    </>
  );
}

// ── Game over ────────────────────────────────────────────────────────────

function Final({ room, you, isHost, send }: { room: RoomView; you: string; isHost: boolean; send: Send }) {
  const sorted = [...room.players].sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
  const top = sorted[0]?.score ?? 0;
  const winners = sorted.filter((p) => p.score === top);
  const ranked = sorted.length > 1;
  const places = medalPlaces(sorted.map((p) => p.score));
  const youWon = winners.some((w) => w.id === you);
  // Play again starts another game straight away, with the same settings; Change settings goes back to the lobby.
  const playAgain = useTap(() => send({ type: "start" }));
  const changeSettings = useTap(() => send({ type: "playAgain" }));

  return (
    <section className={ui.panel}>
      <h2 className={styles.categoryTitle}>
        {!ranked ? "Game over" : winners.length > 1 ? "It's a tie!" : youWon ? "You won!" : `${winners[0].name} wins!`}
      </h2>
      <ol className={styles.players}>
        {sorted.map((p, i) => (
          <li key={p.id} className={`${styles.player} ${p.id === you ? styles.you : ""}`}>
            <span className={styles.medalSlot}>
              {ranked && places[i] ? (
                <Medal place={places[i]!} size={30} />
              ) : (
                <span className={ui.digits}>{1 + sorted.filter((o) => o.score > p.score).length}</span>
              )}
            </span>
            {dot(p)}
            <span className={styles.playerName}>{p.name}</span>
            <span className={`${styles.total} ${ui.digits}`}>{p.score}</span>
          </li>
        ))}
      </ol>
      <div className={`${ui.row} ${styles.finalActions}`}>
        {isHost ? (
          <>
            <button className={`${ui.btn} ${ui.primary}`} type="button" {...playAgain}>
              Play again
            </button>
            <button className={ui.btn} type="button" {...changeSettings}>
              Change settings
            </button>
          </>
        ) : (
          <span className={ui.muted}>The host can start another game.</span>
        )}
      </div>
    </section>
  );
}

/**
 * A plain text box for categories without a list. No suggestions (they'd give answers away); the server forgives
 * capitals, accents, punctuation and small typos (match.ts).
 */
function FreeGuess({
  check,
  onGuess,
  keepFocus = false,
  busy = false,
}: {
  check: (text: string) => string | null;
  onGuess: (text: string) => void;
  /** Keep the box (and a phone's keyboard) open after guessing: in a race or alone, you keep going. */
  keepFocus?: boolean;
  /** Waiting on the server for the last guess: the button can't be pressed, and shows a spinner after a moment. */
  busy?: boolean;
}) {
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const refused = check(text);
    if (refused) {
      setError(refused);
      return;
    }
    setError(null);
    // Close the phone keyboard now, rather than leaving it open while the turn moves on (in a race or alone, empty the
    // box for the next guess instead).
    if (keepFocus) setText("");
    else (document.activeElement as HTMLElement | null)?.blur();
    onGuess(text.trim());
  };
  return (
    <form className={styles.freeForm} onSubmit={submit}>
      <label className={ui.srOnly} htmlFor="guess">
        Your answer
      </label>
      <div className={styles.freeRow}>
        <input
          id="guess"
          // iPhones offer contacts above the keyboard even with autoComplete off, but not for a field named like a search box.
          name="search-guess"
          className={`${ui.input} ${styles.freeInput}`}
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          autoFocus
          maxLength={60}
          placeholder="Answer…"
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setError(null);
          }}
        />
        <BusyButton busy={busy}>Guess</BusyButton>
      </div>
      {error && (
        <p className={`${ui.error} ${styles.bubble}`} role="alert">
          {error}
        </p>
      )}
    </form>
  );
}

/** This category's wrong guesses, oldest first, each once (two players can miss with the same thing). */
export function wrongGuesses(log: TurnLogEntry[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const e of log) {
    const key = e.label.trim().toLowerCase();
    if (e.result !== "wrong" || !key || seen.has(key)) continue;
    seen.add(key);
    out.push(e.label.trim());
  }
  return out;
}
