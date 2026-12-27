import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent } from "react";
import type { DailyRoomProps } from "../../../lib/daily/DailyPage";
import { getCategory, noteOf } from "../categories";
import { loadAnimals, type Animals } from "../animals";
import { disputeFor, missText, useNow } from "../lib/guess";
import { rememberSeen } from "../lib/seen";
import { MAX_ROUND_POINTS, ROUND_SECONDS, type TierIndex } from "../settings";
import { finishHand, startHand, tierFromPoints, type SavedRound } from "../lib/dailyApi";
import PlayingCard from "./PlayingCard";
import SuitIcon from "./SuitIcon";
import { CategoryCard } from "./RoundParts";
import { useScrollToTopOn } from "../../../lib/rooms/useScrollToTopOn";
import Disputes from "../../../lib/ui/Disputes";
import { useRejected } from "../../../lib/useRejected";
import SoundToggle from "../../../lib/ui/SoundToggle";
import { useTicks } from "../../../lib/useTicks";
import { keepAwake, play, prepare, type SoundName } from "../../../lib/sound";
import ui from "../../../lib/ui/ui.module.css";
import styles from "../Wildcard.module.css";
import { focusOnLoad } from "../../../lib/focusOnLoad";

/** A day's play, kept in this browser so a reload (or leaving and coming back) carries on where you were. */
interface Progress {
  categories: string[];
  round: number;
  /** When the current round's time runs out. The clock keeps going if you leave. */
  endsAt: number;
  /** Each round's answer, once played (null: time ran out with none). */
  answers: (SavedRound | null)[];
}

const key = (day: string) => `wildcard-hand-${day}`;

function loadProgress(day: string): Progress | null {
  try {
    return JSON.parse(localStorage.getItem(key(day)) ?? "null") as Progress | null;
  } catch {
    return null;
  }
}

function saveProgress(day: string, p: Progress | null) {
  try {
    if (p) localStorage.setItem(key(day), JSON.stringify(p));
    else localStorage.removeItem(key(day));
  } catch {
    // Storage is off: a reload starts the round over, nothing worse.
  }
}

/** The sounds a Daily hand can make. */
const HAND_SOUNDS: SoundName[] = ["word", "hiddenWord", "notWord", "tick", "tickLast", "timesUp"];

/** The last seconds of a round tick. */
const FINAL_SECONDS = 5;
/** When the dealt card's face shows (seconds): in step with .flipInner's animation. */
const FACE_AT = 0.85;
/** When a wildcard's +100 pops off the card to fly into the total (seconds). */
const FLY_AT = 0.95;

/** A card's notes as it turns face up: higher, longer runs for rarer animals; a fanfare for a wildcard. */
function playReveal(points: number) {
  if (points >= MAX_ROUND_POINTS) play("hiddenWord", { delay: FACE_AT });
  else play("word", { delay: FACE_AT, step: [10, 20, 35, 60].indexOf(points) + 2 });
}

const pointsSoFar = (answers: (SavedRound | null)[]) => answers.reduce((sum, a) => sum + (a?.points ?? 0), 0);

/** When the total starts counting up to a card's points (seconds), once the card's face up and the line has shown. */
const COUNT_AT = 1.15;
/** How long the count takes (seconds). */
const COUNT_FOR = 0.5;

/** A number that counts up from `from` to `to`, easing out, after a delay. Straight to `to` with reduced motion. */
function CountUp({ from, to }: { from: number; to: number }) {
  const [n, setN] = useState(from);
  useEffect(() => {
    let raf = 0;
    const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const start = performance.now() + (still ? 0 : COUNT_AT * 1000);
    const step = (now: number) => {
      const k = still ? 1 : Math.min(1, Math.max(0, (now - start) / (COUNT_FOR * 1000)));
      setN(Math.round(from + (to - from) * (1 - (1 - k) ** 3)));
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [from, to]);
  return <>{n}</>;
}

/**
 * One day's Daily hand, played in the browser (the "room" for the shared daily page): 5 rounds of 30 seconds, each a
 * category. Name one animal that fits; the first that counts is your card for the round, scored by how little known
 * it is. A guess that doesn't count costs nothing. Once the last round ends, it's saved and the page shows your
 * results.
 */
export default function Hand({ day, onExit, exitLabel, onFinished }: DailyRoomProps) {
  const [animals, setAnimals] = useState<Animals | null>(null);
  const [progress, setProgressState] = useState<Progress | null>(() => loadProgress(day));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState<"failed" | "saved" | null>(null);
  const [typed, setTyped] = useState("");
  const [miss, setMiss] = useState<string | null>(null);
  const [shake, setShake] = useState(0);
  const [rejected, reject] = useRejected(`${day}:${progress?.round}`);
  const input = useRef<HTMLInputElement>(null);
  // Every sound of the hand recorded up front, and the speaker kept awake between them (a phone otherwise switches it
  // off in the gaps, and the card's notes come out late), as in Dibs' rounds.
  useEffect(() => {
    prepare(HAND_SOUNDS);
    return keepAwake();
  }, []);
  const setProgress = useCallback(
    (p: Progress | null) => {
      saveProgress(day, p);
      setProgressState(p);
    },
    [day],
  );

  useEffect(() => {
    let cancelled = false;
    loadAnimals().then(
      (a) => !cancelled && setAnimals(a),
      () => !cancelled && setError("Couldn't load the animals. Check your connection and try again."),
    );
    // The clock starts once the animals are ready, so nobody loses seconds to the download.
    if (!loadProgress(day))
      Promise.all([startHand(day), loadAnimals()]).then(
        ([categories]) => {
          if (cancelled) return;
          if (categories === "finished") return onFinished();
          setProgress({ categories, round: 0, endsAt: Date.now() + ROUND_SECONDS * 1000, answers: [] });
        },
        () => !cancelled && setError("Couldn't start today's hand. Try again in a moment."),
      );
    return () => {
      cancelled = true;
    };
  }, [day, onFinished, setProgress]);

  const counted = progress ? progress.answers.length > progress.round : false;
  const now = useNow(!!progress && !counted);
  // Time ran out with no answer: the round is over, empty. Worked out here rather than stored, so a reload after the
  // time's up lands on the round's end too.
  const timeUp = !!progress && !counted && now >= progress.endsAt;
  const answers = useMemo(() => (progress ? (timeUp ? [...progress.answers, null] : progress.answers) : []), [progress, timeUp]);
  const answered = counted || timeUp;
  // Back to the top once the round's card is dealt, and for the next round.
  useScrollToTopOn(progress ? `${progress.round}:${answered}` : null);
  // A wildcard's points fly off the card into the total: where from, measured once the card is face up (keyed by
  // round, so the last round's doesn't show).
  const jackpot = !!progress && answered && (answers[progress.round]?.points ?? 0) >= MAX_ROUND_POINTS;
  const cardBox = useRef<HTMLDivElement>(null);
  const totalBox = useRef<HTMLSpanElement>(null);
  const [fly, setFly] = useState<{ round: number; x: number; y: number } | null>(null);
  const round = progress?.round ?? -1;
  useEffect(() => {
    if (!jackpot) return;
    const t = setTimeout(() => {
      const c = cardBox.current?.getBoundingClientRect();
      const n = totalBox.current?.getBoundingClientRect();
      setFly({
        round,
        x: c && n ? c.left + c.width / 2 - (n.left + n.width / 2) : 0,
        y: c && n ? c.top + c.height * 0.22 - (n.top + n.height / 2) : 0,
      });
    }, FLY_AT * 1000);
    return () => clearTimeout(t);
  }, [jackpot, round]);
  const secondsLeft = progress ? Math.min(ROUND_SECONDS, Math.max(0, Math.ceil((progress.endsAt - now) / 1000))) : null;
  useTicks(secondsLeft, !answered && secondsLeft != null && secondsLeft <= FINAL_SECONDS);
  // Out of time while you watched (not on coming back to a round that ran out).
  const wasTimeUp = useRef(timeUp);
  useEffect(() => {
    if (timeUp && !wasTimeUp.current) play("timesUp");
    wasTimeUp.current = timeUp;
  }, [timeUp]);

  // Each round's category, once it's played, so a room's game picks others (see seen.ts).
  const playing = progress?.categories[progress.round];
  useEffect(() => {
    if (playing) rememberSeen(playing);
  }, [playing]);

  const over = !!progress && answers.length >= progress.categories.length;
  const save = useCallback(
    (p: Progress, answers: (SavedRound | null)[]) => {
      const rounds = p.categories.map((category, i) => answers[i] ?? { category, animal: null, name: null, points: 0 });
      return finishHand(day, rounds).then(
        () => setSaving("saved"),
        () => setSaving("failed"),
      );
    },
    [day],
  );
  const saveStarted = useRef(false);
  useEffect(() => {
    if (!over || !progress || saveStarted.current) return;
    saveStarted.current = true;
    void save(progress, answers);
  }, [over, progress, answers, save]);

  if (error)
    return (
      <section className={ui.panel}>
        <p className={ui.error}>{error}</p>
        <button className={ui.btn} type="button" onClick={onExit}>
          Back
        </button>
      </section>
    );
  if (!animals || !progress) return <p className={styles.loading}>Shuffling the deck…</p>;

  const categoryId = progress.categories[progress.round];
  const category = getCategory(categoryId);
  const note = category && noteOf(category);
  const answer = answered ? answers[progress.round] : undefined;
  const last = progress.round === progress.categories.length - 1;
  const left = secondsLeft ?? ROUND_SECONDS;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (answered || !typed.trim()) return;
    const g = animals.judge(typed, categoryId);
    if (g.result !== "counted") {
      play("notWord", { volume: 0.6 });
      setMiss(missText(g));
      const disputed = disputeFor(g, categoryId);
      if (disputed !== undefined) reject(typed, disputed);
      setShake((n) => n + 1);
      return;
    }
    const saved: SavedRound = {
      category: categoryId,
      animal: g.animal.id,
      name: g.animal.name,
      points: g.points,
      suit: g.animal.suit,
    };
    playReveal(g.points);
    setProgress({ ...progress, answers: [...progress.answers, saved] });
  };
  const next = () => {
    if (!last) {
      setTyped("");
      setMiss(null);
      return setProgress({ ...progress, answers, round: progress.round + 1, endsAt: Date.now() + ROUND_SECONDS * 1000 });
    }
    if (saving === "failed") {
      setSaving(null);
      return void save(progress, answers);
    }
    setProgress(null);
    onFinished();
  };

  const tierOfAnswer = (a: SavedRound | null | undefined) => (a ? (tierFromPoints(a.points) as TierIndex) : null);
  const suitOfAnswer = (a: SavedRound | null | undefined) => (a?.animal != null ? animals.byId.get(a.animal)?.suit : null);

  return (
    <div className={styles.wrap}>
      <div className={styles.bar}>
        <button type="button" onClick={onExit}>
          ← {exitLabel}
        </button>
        {/* (Not under a "← Wildcard" back link: once is enough.) */}
        {exitLabel !== "Wildcard" && <span className={styles.logo}>Wildcard</span>}
        <span className={styles.barRight}>
          Round {progress.round + 1} of {progress.categories.length}
          <SoundToggle className={styles.sound} />
        </span>
      </div>

      <div className={`${styles.stage} ${styles.stageStrip}`}>
        {!answered ? (
          <CategoryCard strip kicker="Name an animal" title={category?.title} note={note} left={left} seconds={ROUND_SECONDS} />
        ) : answer ? (
          <div key={progress.round} ref={cardBox} className={styles.flipBox}>
            {answer.points >= MAX_ROUND_POINTS && (
              <>
                <div className={styles.burst} aria-hidden="true" />
                {[1, 2, 3, 4].map((n) => (
                  <SuitIcon key={n} suit="paw" className={`${styles.pawPrint} ${styles[`pawPrint${n}`]}`} />
                ))}
              </>
            )}
            {/* The deck it's drawn from, under it. */}
            <div className={styles.deck} aria-hidden="true">
              <PlayingCard className={styles.dealtFace} state="faceDown" />
              <PlayingCard className={styles.dealtFace} state="faceDown" />
            </div>
            <div className={styles.lift}>
              <div className={styles.flipInner}>
                <PlayingCard className={styles.dealtFace} state="faceDown" />
                <PlayingCard
                  className={`${styles.dealtFace} ${styles.flipFront} ${answer.points >= MAX_ROUND_POINTS ? styles.jackpot : ""}`}
                  tier={tierOfAnswer(answer)}
                  name={answer.name}
                  suit={suitOfAnswer(answer)}
                />
              </div>
            </div>
          </div>
        ) : (
          <PlayingCard className={styles.dealt} state="empty" name="Time's up" foot={category?.title} />
        )}
        <div className={styles.side}>
          {!answered ? (
            <>
              <form className={styles.answerRow} onSubmit={submit}>
                <input
                  key={shake}
                  ref={input}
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
          ) : (
            <>
              {last && saving === "failed" && <p className={ui.error}>Couldn't save your hand. Check your connection.</p>}
              <button
                className={`${ui.btn} ${ui.primary} ${styles.full} ${styles.nextBtn}`}
                type="button"
                disabled={last && saving === null}
                onClick={next}
                autoFocus={focusOnLoad()}
              >
                {!last ? "Next round" : saving === null ? "Saving…" : saving === "failed" ? "Try again" : "See your results"}
              </button>
              <p className={`${styles.soFar} ${answer ? styles.afterFlip : ""}`}>
                <span ref={totalBox} className={`${styles.total} ${answer && !jackpot ? styles.totalTick : ""}`}>
                  {!answer ? (
                    pointsSoFar(answers)
                  ) : !jackpot ? (
                    <CountUp from={pointsSoFar(answers) - answer.points} to={pointsSoFar(answers)} />
                  ) : fly?.round !== progress.round ? (
                    pointsSoFar(answers) - answer.points
                  ) : (
                    <>
                      <span className={styles.totalBefore}>{pointsSoFar(answers) - answer.points}</span>
                      <span className={styles.totalAfter}>{pointsSoFar(answers)}</span>
                      <span
                        className={styles.flyPoints}
                        style={{ "--x": `${fly.x}px`, "--y": `${fly.y}px` } as CSSProperties}
                        aria-hidden="true"
                      >
                        +{answer.points}
                      </span>
                      <span className={styles.landRing} aria-hidden="true" />
                    </>
                  )}
                </span>{" "}
                points so far
              </p>
            </>
          )}
          <div className={styles.handRow} aria-label="Your hand so far">
            {progress.categories.map((c, i) => {
              if (i >= answers.length) return <PlayingCard key={c} className={styles.handCard} state="faceDown" />;
              const a = answers[i];
              const cls = `${styles.handCard} ${i === progress.round && answer ? styles.afterFlip : ""}`;
              return a ? (
                <PlayingCard key={c} className={cls} tier={tierOfAnswer(a)} name={a.name} suit={suitOfAnswer(a)} />
              ) : (
                <PlayingCard key={c} className={cls} state="empty" name="–" foot="" />
              );
            })}
          </div>
          {answered && <Disputes className={styles.disputes} game="wildcard" rejected={rejected} />}
        </div>
      </div>
    </div>
  );
}
