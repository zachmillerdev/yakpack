import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import type { DailyRoomProps } from "../../../lib/daily/DailyPage";
import { getCategory, noteOf } from "../categories";
import { loadAnimals, type Animals } from "../animals";
import { missText, useNow } from "../lib/guess";
import { ROUND_SECONDS, TIERS, type TierIndex } from "../settings";
import { finishHand, startHand, tierFromPoints, type SavedRound } from "../lib/dailyApi";
import PlayingCard from "./PlayingCard";
import ui from "../../ballpark/components/ui.module.css";
import styles from "../Wildcard.module.css";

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

const pointsSoFar = (answers: (SavedRound | null)[]) => answers.reduce((sum, a) => sum + (a?.points ?? 0), 0);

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
  const input = useRef<HTMLInputElement>(null);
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
  const left = Math.min(ROUND_SECONDS, Math.max(0, Math.ceil((progress.endsAt - now) / 1000)));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (answered || !typed.trim()) return;
    const g = animals.judge(typed, categoryId);
    if (g.result !== "counted") {
      setMiss(missText(g));
      setShake((n) => n + 1);
      return;
    }
    const saved: SavedRound = { category: categoryId, animal: g.animal.id, name: g.animal.name, points: g.points };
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

  return (
    <div className={styles.wrap}>
      <div className={styles.bar}>
        <button type="button" onClick={onExit}>
          ← {exitLabel}
        </button>
        {/* (Not under a "← Wildcard" back link: once is enough.) */}
        {exitLabel !== "Wildcard" && (
          <span className={styles.logo}>
            Wild<b>card</b>
          </span>
        )}
        <span>
          Round {progress.round + 1} of {progress.categories.length}
        </span>
      </div>

      <div className={styles.strip} aria-label="Your hand so far">
        {progress.categories.map((c, i) =>
          i < answers.length ? (
            answers[i] ? (
              <PlayingCard key={c} tier={tierOfAnswer(answers[i])} name={answers[i]!.name} foot="" />
            ) : (
              <PlayingCard key={c} state="empty" />
            )
          ) : i === progress.round ? (
            <PlayingCard key={c} state="now" corner={String(i + 1)} />
          ) : (
            <PlayingCard key={c} state="faceDown" corner={String(i + 1)} />
          ),
        )}
      </div>

      <section className={ui.panel}>
        <div className={styles.roundHead}>
          <div>
            <span className={styles.kicker}>Name one</span>
            <h2 className={styles.prompt}>{category?.title}</h2>
            {note && <p className={styles.note}>{note}</p>}
          </div>
          {!answered && (
            <div className={styles.clock}>
              <span className={styles.secs} aria-label={`${left} seconds left`}>
                {left}
              </span>
              <span className={styles.unit}>sec</span>
            </div>
          )}
        </div>
        {!answered ? (
          <>
            <div className={styles.timeBar} aria-hidden="true">
              <i style={{ width: `${(100 * left) / ROUND_SECONDS}%` }} />
            </div>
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
                aria-label={`Name an animal: ${category?.title}`}
                placeholder="Type an animal"
                autoComplete="off"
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
            <div className={styles.legend}>
              {TIERS.map((t, i) => (
                <span key={t.name} className={`${styles.chip} ${styles[`t${i}`]}`}>
                  {t.name} <b>{t.points}</b>
                </span>
              ))}
            </div>
          </>
        ) : (
          <>
            {answer ? (
              <PlayingCard className={styles.dealt} tier={tierOfAnswer(answer)} name={answer.name} />
            ) : (
              <PlayingCard className={styles.dealt} state="empty" name="Time's up" foot={category?.title} />
            )}
            {last && saving === "failed" && <p className={ui.error}>Couldn't save your hand. Check your connection.</p>}
            <button
              className={`${ui.btn} ${ui.primary}`}
              style={{ width: "100%" }}
              type="button"
              disabled={last && saving === null}
              onClick={next}
              autoFocus
            >
              {!last ? "Next round" : saving === null ? "Saving…" : saving === "failed" ? "Try again" : "See your results"}
            </button>
          </>
        )}
      </section>
      <p className={styles.soFar}>{pointsSoFar(answers)} points so far</p>
    </div>
  );
}
