// A round in a Wildcard room: everyone names an animal for the category.
import { useState, type FormEvent } from "react";
import type { RoomView } from "../protocol";
import { getCategory, noteOf } from "../categories";
import type { Animals } from "../animals";
import { disputeFor, missText, useNow } from "../lib/guess";
import { useTicks } from "../../../lib/useTicks";
import { play } from "../../../lib/sound";
import { TvIcon } from "../../../lib/rooms/tv/TvCard";
import PlayingCard from "./PlayingCard";
import { CategoryCard } from "./RoundParts";
import ui from "../../../lib/ui/ui.module.css";
import styles from "../Wildcard.module.css";
import r from "./Room.module.css";
import { Seat, type Send, seats } from "./roomParts";

/** The last seconds of a round tick, while you're still to answer. */
const FINAL_SECONDS = 5;
export function Round({
  room,
  you,
  send,
  animals,
  failed,
  onReject,
}: {
  room: RoomView;
  you: string;
  send: Send;
  animals: Animals | null;
  failed: boolean;
  /** A guess that didn't count, for the end of the round. */
  onReject: (guess: string, categoryId: string | null) => void;
}) {
  const categoryId = room.category!;
  const category = getCategory(categoryId);
  const note = category && noteOf(category);
  const timed = room.deadline != null;
  const now = useNow(timed);
  const left = room.deadline ? Math.max(0, Math.ceil((room.deadline - now) / 1000)) : null;
  const answered = !!room.players.find((p) => p.id === you)?.answered;
  // Your locked-in animal (the room doesn't send it back until the reveal).
  const [mine, setMine] = useState<string | null>(null);
  const [typed, setTyped] = useState("");
  const [miss, setMiss] = useState<string | null>(null);
  const [shake, setShake] = useState(0);
  const timeUp = left === 0;
  useTicks(left, left != null && left <= FINAL_SECONDS && !answered && room.screens === 0);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!animals || answered || mine || !typed.trim()) return;
    const g = animals.judge(typed, categoryId);
    if (g.result !== "counted") {
      setMiss(missText(g));
      const disputed = disputeFor(g, categoryId);
      if (disputed !== undefined) onReject(typed, disputed);
      setShake((n) => n + 1);
      return;
    }
    setMine(g.animal.name);
    play("lockIn");
    send({ type: "answer", animal: g.animal.id, name: g.animal.name, points: g.points, suit: g.animal.suit });
  };

  const players = room.players.filter((p) => p.connected || p.answered);
  const inCount = players.filter((p) => p.answered).length;
  const lockedIn = mine ?? (answered ? "Your answer" : null);

  return (
    <>
      <div className={`${styles.stage} ${styles.stageStrip}`}>
        <CategoryCard
          strip
          kicker={`Round ${room.index + 1} of ${room.count} · Name an animal`}
          title={category?.title}
          note={lockedIn ? null : note}
          left={left}
          seconds={room.settings.seconds}
        />
        <div className={styles.side}>
          {lockedIn ? (
            <div className={r.locked}>
              <span className={r.lockedKicker}>Locked in</span>
              <b className={r.lockedName}>{lockedIn}</b>
              <span className={r.lockedNote}>Hidden until the round ends</span>
            </div>
          ) : timeUp ? (
            <div className={r.locked}>
              <b className={r.lockedName}>Time's up</b>
            </div>
          ) : !animals ? (
            <p className={ui.muted}>{failed ? "Couldn't load the animals. Check your connection." : "Shuffling the deck…"}</p>
          ) : (
            <>
              <form className={styles.answerRow} onSubmit={submit}>
                <input
                  key={shake}
                  className={`${styles.input} ${miss ? styles.wrong : ""}`}
                  value={typed}
                  onChange={(e) => {
                    setTyped(e.target.value);
                    setMiss(null);
                  }}
                  // Not "name" in its label: browsers took it for a person's name and offered to fill it in.
                  aria-label={`An animal: ${category?.title}`}
                  name="animal"
                  placeholder="Type an animal"
                  autoComplete="off"
                  data-1p-ignore
                  data-lpignore="true"
                  data-form-type="other"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  enterKeyHint="go"
                  autoFocus
                />
                <button className={`${ui.btn} ${ui.primary}`} type="submit" disabled={!typed.trim()}>
                  Lock in
                </button>
              </form>
              <p className={styles.miss} role="status">
                {miss}
              </p>
            </>
          )}
        </div>
      </div>
      {room.screens > 0 ? (
        <p className={r.watchTv}>
          <TvIcon />
          Watch the TV for the reveal
        </p>
      ) : room.players.length === 1 ? null : (
        <>
          <span className={`${r.kicker} ${r.count}`}>
            {inCount} of {players.length} locked in
          </span>
          <div className={r.table}>
            {seats(room, you)
              .filter((p) => p.connected || p.answered)
              .map((p) => (
                <Seat key={p.id} player={p} you={you}>
                  {p.answered ? (
                    <PlayingCard state="faceDown" name="✓" foot="" className={r.check} />
                  ) : (
                    <div className={`${styles.card} ${r.thinking}`}>Thinking…</div>
                  )}
                </Seat>
              ))}
          </div>
        </>
      )}
    </>
  );
}
