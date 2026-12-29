// A category in play: the pie, the guess box, whose turn it is.
import { type CSSProperties, type FormEvent, useState } from "react";
import { LISTS } from "../lists";
import { compactText } from "../match";
import type { PublicPlayer, RoomView } from "../protocol";
import { useNow } from "../lib/useRoom";
import { useTicks } from "../lib/useSounds";
import { isPending } from "../../../lib/rooms/predict";
import { useTap } from "../../../lib/useTap";
import OptionPicker from "../../../lib/ui/OptionPicker";
import BusyButton from "../../../lib/ui/BusyButton";
import TimerBar, { LOW_TIME_SHARE } from "../../../lib/ui/TimerBar";
import Hearts from "./Hearts";
import Pie, { MissChips, PlayAnswers } from "./Pie";
import ui from "../../../lib/ui/ui.module.css";
import styles from "./Slice.module.css";
import { TvIcon } from "../../../lib/rooms/tv/TvCard";
import { describe, dot, type Pending, type Send, wrongGuesses } from "./roomParts";

export function Turns({
  room,
  you,
  isHost,
  send,
  notice,
  pending,
}: {
  room: RoomView;
  you: string;
  isHost: boolean;
  send: Send;
  notice: { message: string; at: number } | null;
  pending: Pending;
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
  // Send a guess. On a phone, also go back to the top of the page, and taking turns, close the keyboard as the turn
  // moves on.
  const guess = (msg: Parameters<Send>[0]) => {
    send(msg);
    if (!window.matchMedia("(max-width: 680px)").matches) return;
    if (!keepTyping) (document.activeElement as HTMLElement | null)?.blur();
    setTimeout(() => window.scrollTo({ top: 0, behavior: "smooth" }), 60);
  };
  // What you've guessed that the room hasn't checked yet.
  const checking = pending.flatMap((m) =>
    m.type !== "guess" ? [] : "pick" in m ? [list?.options.find((o) => o.id === m.pick)?.name ?? ""] : [m.text],
  );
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
            {isHost && room.canSkip && <SkipCategory send={send} busy={isPending(pending, "skip")} />}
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
                    busy={checking.length > 0 && !race}
                    keepFocus={keepTyping}
                    onPick={(pick) => guess({ type: "guess", pick })}
                  />
                ) : (
                  <FreeGuess
                    key={boxKey}
                    keepFocus={keepTyping}
                    busy={checking.length > 0 && !race}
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
                {/* (On a turn, the guess is still in the box. In a race it empties, ready for the next.) */}
                {myTurn && race && checking.length > 0 ? (
                  <p className={`${styles.bubble} ${styles.checking}`} role="status">
                    Checking {checking.join(", ")}…
                  </p>
                ) : (
                  myTurn && showNotice && <p className={`${ui.error} ${styles.bubble}`}>{showNotice}</p>
                )}
              </div>
              {!myTurn && race && (
                <div className={`${styles.turnLayer} ${styles.waitLayer}`}>
                  <p className={styles.outBox}>{inGame ? "You're out." : "Watch the others race."}</p>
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
function SkipCategory({ send, busy }: { send: Send; busy: boolean }) {
  const skip = useTap(() => send({ type: "skip" }));
  return (
    <button className={`${ui.btn} ${styles.skip}`} type="button" aria-label="New category" title="New category" disabled={busy} {...skip}>
      <svg viewBox="0 0 24 24" aria-hidden="true" className={styles.skipIcon}>
        <path d="M4 9h13l-3.5-3.5M20 15H7l3.5 3.5" />
      </svg>
      New category
    </button>
  );
}

/** Everyone in turn order: who's guessing, and points so far. (Not on phones: a category fits on the screen without it.) */
function TurnOrder({ room, you }: { room: RoomView; you: string }) {
  const byId = new Map(room.players.map((p) => [p.id, p]));
  const order = room.order.map((id) => byId.get(id)).filter((p): p is PublicPlayer => !!p);
  return (
    <section className={`${ui.panel} ${styles.playBoard}`}>
      <div className={styles.boardHead}>
        <h3 className={styles.panelLabel}>Scoreboard</h3>
        <span className={styles.panelLabel}>Points</span>
      </div>
      <ol className={`${styles.players} ${styles.twoColumns}`} style={{ "--rows": Math.ceil(order.length / 2) } as CSSProperties}>
        {order.map((p) => {
          const turn = room.turn === p.id;
          const pts = room.roundPoints[p.id] ?? 0;
          const lives = room.lives[p.id] ?? 0;
          return (
            <li
              key={p.id}
              aria-current={turn || undefined}
              className={`${styles.player} ${turn ? styles.current : ""} ${p.id === you ? styles.you : ""} ${p.connected ? "" : styles.away} ${lives === 0 ? styles.outPlayer : ""}`}
            >
              {dot(p)}
              <span className={styles.playerName}>
                {p.name}
                {turn && <span className={`${styles.tag} ${styles.turnTag}`}>Guessing</span>}
                {!p.connected && <span className={styles.tag}>Away</span>}
              </span>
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
        <BusyButton busy={busy} keepFocus={keepFocus}>
          Guess
        </BusyButton>
      </div>
      {error && (
        <p className={`${ui.error} ${styles.bubble}`} role="alert">
          {error}
        </p>
      )}
    </form>
  );
}
