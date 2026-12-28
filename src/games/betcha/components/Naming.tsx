// Naming them against the clock, after a 3-2-1.
import { type CSSProperties, type FormEvent, useEffect, useRef, useState } from "react";
import type { Faceoff, RoomView } from "../protocol";
import { ANSWER_MAX_CHARS } from "../settings";
import { judgeLine } from "../lib/text";
import { useNow } from "../lib/useRoom";
import { useGoSound } from "../lib/useSounds";
import { useKeepTopAboveKeyboard } from "../../../lib/viewport";
import { isPending } from "../../../lib/rooms/predict";
import BusyButton from "../../../lib/ui/BusyButton";
import ui from "../../../lib/ui/ui.module.css";
import styles from "../Betcha.module.css";
import { Clock, colorOf, type Ctx, Dot, mmss, nameOf, type Notice, player } from "./roomParts";
import { ProveBanner, YourBet } from "./Betting";

export function Naming({ room, fo, you, isHost, send, pending, notice, ending }: Ctx & { notice: Notice; ending: string | null }) {
  const now = useNow(true);
  const started = !!ending || (fo.startsAt != null && now >= fo.startsAt);
  useGoSound(started, room.screens === 0);
  if (!started) return <Countdown room={room} fo={fo} left={Math.ceil(((fo.startsAt ?? now) - now) / 1000)} />;
  return <Race room={room} fo={fo} you={you} send={send} pending={pending} notice={notice} isHost={isHost} ending={ending} />;
}

/** The 3-2-1: whoever's naming them, and how many, with each number pulsing in. */
function Countdown({ room, fo, left }: { room: RoomView; fo: Faceoff; left: number }) {
  const namer = player(room, fo.namer);
  const n = Math.max(1, Math.min(3, left));
  return (
    <section className={`${ui.panel} ${styles.countdown}`}>
      {fo.caller && <ProveBanner room={room} fo={fo} />}
      <p className={styles.waiting}>
        <Dot player={namer} />
        {namer?.name} names {fo.bid?.n}
      </p>
      <h2 className={styles.category}>{fo.category.title}</h2>
      <div key={n} className={styles.countN} style={{ "--c": colorOf(namer) } as CSSProperties} aria-live="polite">
        {n}
      </div>
    </section>
  );
}

/**
 * The race to name them. As it ends (`ending`: "Got 'em!", "Time's up!"), it stays up for a moment, stopped, with the
 * last answer in and the words stamped over it, so everyone sees how it finished.
 */
function Race({ room, fo, you, send, pending, notice, ending }: Ctx & { notice: Notice; ending: string | null }) {
  const namer = player(room, fo.namer);
  const mine = fo.namer === you;
  const bid = fo.bid!.n;
  const open = fo.category.total == null;
  // The count is only the answers sure to count. An open category's others wait on the judge (their pips come next)
  // or were ruled out.
  const sure = open ? fo.marks.filter((m) => m === true).length : fo.named.length;
  const waiting = open ? fo.marks.filter((m) => m === null).length : 0;
  const ruledOut = open ? fo.marks.filter((m) => m === false).length : 0;
  const judging = open && fo.judge === you && !mine;
  // Waiting on the judge first, then ruled out, then the ones that count; each newest first.
  const rank = (i: number) => (fo.marks[i] === null ? 0 : fo.marks[i] === false ? 1 : 2);
  const order = fo.named.map((_, i) => i).sort((x, y) => (open ? rank(x) - rank(y) : 0) || y - x);
  const [text, setText] = useState("");
  const input = useRef<HTMLInputElement>(null);
  useKeepTopAboveKeyboard(input, mine && !ending);
  useEffect(() => {
    if (mine) input.current?.focus();
  }, [mine]);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    send({ type: "answer", text: text.trim() });
    setText("");
    input.current?.focus();
  };
  // What you've named that the room hasn't checked yet, newest first like the rest.
  const checking = pending.reduce<string[]>((names, m) => (m.type === "answer" ? [m.text, ...names] : names), []);
  // Once it's over, the clock stops where it was (the deadline is gone by then).
  const [kept, setKept] = useState(fo.deadline);
  if (!ending && kept !== fo.deadline) setKept(fo.deadline);
  const deadline = ending ? kept : fo.deadline;
  const live = useNow(true);
  const now = ending ? (fo.endedAt ?? live) : live;
  const left = Math.ceil(Math.max(0, (deadline ?? now) - now) / 1000);
  const showNotice = mine && !ending && notice && now - notice.at < 2500 ? notice : null;
  // The answer that did it, when they named enough.
  const winning = ending && fo.result?.early && fo.result.made ? fo.named.length - 1 : -1;
  const c = { "--c": colorOf(namer) } as CSSProperties;

  return (
    <section className={`${ui.panel} ${styles.stack} ${styles.goIn} ${ending ? styles.held : ""}`} style={c}>
      {ending && (
        <div className={styles.heldStamp} role="status">
          <span>{ending}</span>
        </div>
      )}
      <div className={styles.headTop}>
        <span className={styles.who}>
          <Dot player={namer} />
          {mine ? "Prove it!" : `${namer?.name} is proving it`}
        </span>
        {/* Up here, so the phone's keyboard never hides it. */}
        <span className={`${styles.timeLeft} ${left <= 10 ? styles.clockLow : ""}`} role="timer">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="12" cy="13" r="8" />
            <path d="M12 9v4l2.5 2M10 2h4" />
          </svg>
          {mmss(left)}
        </span>
      </div>
      <Clock deadline={deadline} at={ending ? now : undefined} seconds={room.settings.minutes * 60} color={colorOf(namer)} label={false} />
      <div>
        <h2 className={`${styles.category} ${styles.categorySmall}`}>{fo.category.title}</h2>
        {open && <p className={styles.count}>{judgeLine(room, fo, you)}</p>}
      </div>
      <div className={styles.progress}>
        <span key={sure} className={`${styles.got} ${sure ? styles.tick : ""}`}>
          {sure}
        </span>
        <span className={styles.of}>/ {bid}</span>
      </div>
      {bid <= 30 && (
        <div className={styles.pips} aria-hidden="true">
          {Array.from({ length: bid }, (_, i) => (
            <i key={i} className={i < sure ? styles.pipOn : i < sure + waiting ? styles.pipReview : ""}>
              {i >= sure && i < sure + waiting && "?"}
            </i>
          ))}
        </div>
      )}
      {mine && (
        <form className={styles.answerRow} onSubmit={submit}>
          <input
            ref={input}
            // iPhones offer contacts above the keyboard even with autoComplete off, but not for a field named like a search box.
            name="search-guess"
            className={ui.input}
            disabled={!!ending}
            value={text}
            maxLength={ANSWER_MAX_CHARS}
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="words"
            spellCheck={false}
            enterKeyHint="send"
            aria-label="Name one"
            placeholder="Name one…"
            onChange={(e) => setText(e.target.value)}
          />
          {/* Tapping it doesn't take the focus from the box, so the phone's keyboard stays up for the next one. */}
          <button className={`${ui.btn} ${ui.primary}`} type="submit" disabled={!!ending} onMouseDown={(e) => e.preventDefault()}>
            Enter
          </button>
        </form>
      )}
      {showNotice && (
        <div key={showNotice.at} className={styles.toast} role="status">
          {showNotice.message}
        </div>
      )}
      {waiting > 0 && !judging && !ending && (
        <p className={styles.waitLine}>
          {waiting} for {nameOf(room, fo.judge)} to check
        </p>
      )}
      {judging && waiting > 0 && !ending && (
        <div className={styles.tray}>
          <p className={styles.trayHead}>Rule now, or wait for the end</p>
          <ul className={styles.judgeRows}>
            {order
              .filter((i) => fo.marks[i] === null)
              .map((i) => (
                <li key={fo.named[i]} className={styles.judgeRow}>
                  <span className={styles.judgeName}>{fo.named[i]}</span>
                  <span className={styles.judgePair}>
                    {([true, false] as const).map((counts) => (
                      <button
                        key={String(counts)}
                        className={styles.judgeBtn}
                        type="button"
                        aria-label={`${fo.named[i]} ${counts ? "counts" : "doesn't count"}`}
                        onClick={() => send({ type: "mark", index: i, counts })}
                      >
                        {counts ? "✓" : "✗"}
                      </button>
                    ))}
                  </span>
                </li>
              ))}
          </ul>
        </div>
      )}
      {(fo.named.length > 0 || checking.length > 0) && (
        <div className={styles.chips}>
          {checking.map((name, i) => (
            <span key={`checking-${i}`} className={`${styles.chipIn} ${styles.chipChecking}`}>
              {name}…
            </span>
          ))}
          {order.map((i) => {
            const mark = fo.marks[i];
            return (
              <span
                key={fo.named[i]}
                className={`${styles.chipIn} ${i === fo.named.length - 1 ? styles.chipNew : ""} ${i === winning ? styles.chipLast : ""} ${
                  mark === null ? styles.chipReview : mark === false ? styles.chipOut : styles.chipYes
                }`}
              >
                {mark !== null && <span aria-hidden="true">{mark ? "✓ " : "✗ "}</span>}
                {fo.named[i]}
                {mark === null && (
                  <>
                    <span aria-hidden="true"> ?</span>
                    <span className={ui.srOnly}> (for the judge)</span>
                  </>
                )}
                {mark === false && <span className={ui.srOnly}> (ruled out)</span>}
              </span>
            );
          })}
        </div>
      )}
      {mine && open && !ending && fo.named.length - ruledOut >= bid && (
        <BusyButton
          className={`${ui.btn} ${ui.primary} ${styles.wide} ${styles.slideUp}`}
          type="button"
          busy={isPending(pending, "done")}
          onClick={() => send({ type: "done" })}
        >
          I'm done
        </BusyButton>
      )}
      <YourBet room={room} fo={fo} you={you} />
    </section>
  );
}
