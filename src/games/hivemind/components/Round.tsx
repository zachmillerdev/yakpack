// A round: the category, your answer and your bet. Both are locked in together, and can't be changed.
import { useEffect, useRef, useState, type FormEvent } from "react";
import type { RoomView } from "../protocol";
import { ANSWER_MAX_CHARS, MODE_GOALS, MODE_NAMES } from "../settings";
import { serverNow } from "../../../lib/rooms/clock";
import { useNow } from "../../../lib/rooms/useRoomSocket";
import { useTicks } from "../../../lib/useTicks";
import { play } from "../../../lib/sound";
import TimerBar from "../../../lib/ui/TimerBar";
import ui from "../../../lib/ui/ui.module.css";
import styles from "../Hivemind.module.css";
import { Dot, Hex, type Send } from "./roomParts";

/** The last seconds of a round tick, while you're still to answer. */
const FINAL_SECONDS = 5;
/** What you've typed is sent this long before time's up, so it gets there. */
const SEND_EARLY_MS = 600;

export function Round({ room, you, send }: { room: RoomView; you: string; send: Send }) {
  const now = useNow(true);
  const left = Math.max(0, Math.ceil(((room.deadline ?? now) - now) / 1000));
  const [text, setText] = useState("");
  // The last round's bet is the only one left, so it's picked for you.
  const [picked, setPicked] = useState<number | null>(room.bets.length === 1 ? room.bets[0]! : null);
  const [note, setNote] = useState<string | null>(null);
  const { mine, bets, index, deadline } = room;
  const bet = picked != null && bets.includes(picked) ? picked : null;
  useTicks(left, left <= FINAL_SECONDS && !mine && room.screens === 0);

  const lockIn = (bet: number) => {
    play("lockIn");
    send({ type: "answer", index, text: text.replace(/\s+/g, " ").trim(), bet });
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (mine) return;
    if (!text.trim()) setNote("Type an answer first.");
    else if (bet == null) setNote("Now pick your bet.");
    else lockIn(bet);
  };

  // Out of time with something typed: it's sent as it is, on your lowest bet if you hadn't picked one.
  const lastChance = useRef(() => {});
  useEffect(() => {
    lastChance.current = () => {
      if (!mine && text.trim() && bets.length) lockIn(bet ?? bets[0]!);
    };
  });
  useEffect(() => {
    if (deadline == null) return;
    const timer = setTimeout(() => lastChance.current(), Math.max(0, deadline - serverNow() - SEND_EARLY_MS));
    return () => clearTimeout(timer);
  }, [deadline]);

  const here = room.players.filter((p) => p.connected || p.answered);
  return (
    <>
      <section className={`${ui.panel} ${styles.round}`}>
        <div className={styles.head}>
          <span>
            Round {index + 1} of {room.count} · {MODE_NAMES[room.settings.mode]}
          </span>
          <span className={`${styles.seconds} ${left <= FINAL_SECONDS ? styles.low : ""}`}>{left}s</span>
        </div>
        {deadline != null && <TimerBar deadline={deadline} totalSeconds={room.settings.seconds} />}
        <h2 className={styles.category}>{room.category}</h2>
        {mine ? (
          <div className={styles.locked}>
            <span className={ui.label}>Locked in</span>
            <span className={styles.lockedAnswer}>
              <b>{mine.text}</b>
              <Hex className={styles.hexOn}>{mine.bet}</Hex>
            </span>
          </div>
        ) : (
          <form onSubmit={submit}>
            <p className={styles.goal}>{MODE_GOALS[room.settings.mode]}</p>
            <div className={styles.answerRow}>
              <input
                className={ui.input}
                value={text}
                maxLength={ANSWER_MAX_CHARS}
                onChange={(e) => {
                  setText(e.target.value);
                  setNote(null);
                }}
                aria-label="Your answer"
                placeholder="Your answer"
                // Not a field browsers fill in for you.
                name="hive-answer"
                autoComplete="off"
                data-1p-ignore
                data-lpignore="true"
                data-form-type="other"
                enterKeyHint="go"
                autoFocus
              />
              <button className={`${ui.btn} ${ui.primary}`} type="submit" disabled={left === 0}>
                Lock in
              </button>
            </div>
            {/* Above the bets, where a phone's keyboard doesn't cover it. */}
            <p className={`${ui.label} ${styles.betLabel} ${note ? styles.note : ""}`} role="status">
              {note ?? "Your bet: how sure are you?"}
            </p>
            <div className={styles.bets} role="group" aria-label="Your bet">
              {Array.from({ length: room.count }, (_, i) => i + 1).map((n) => (
                <button
                  key={n}
                  type="button"
                  className={styles.bet}
                  aria-pressed={bet === n}
                  aria-label={bets.includes(n) ? `Bet ${n}` : `${n}, used`}
                  disabled={!bets.includes(n)}
                  // Keeps the focus in the box, so a phone's keyboard stays open.
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    setPicked(n);
                    setNote(null);
                  }}
                >
                  <Hex className={bet === n ? styles.hexOn : ""}>{n}</Hex>
                </button>
              ))}
            </div>
          </form>
        )}
      </section>
      <ul className={styles.who} aria-label="Locked in">
        {here.map((p) => (
          <li key={p.id} className={p.answered ? styles.in : ""}>
            <Dot player={p} />
            {p.id === you ? "You" : p.name}
            {p.answered && <span aria-label="locked in">✓</span>}
          </li>
        ))}
      </ul>
    </>
  );
}
