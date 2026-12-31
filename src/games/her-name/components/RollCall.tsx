import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { DailyRoomProps } from "../../../lib/daily/DailyPage";
import { getCategory, promptOf } from "../categories";
import { ROUND_SECONDS, TIERS } from "../settings";
import { loadWomen, type Woman, type Women } from "../women";
import { fetchLeftovers, finishRollCall, startRollCall } from "../lib/dailyApi";
import { introSeen, rememberIntro } from "../../../lib/daily/intro";
import { answerOf } from "../lib/answer";
import { pickTagNames, saveTagNames } from "../lib/cardNames";
import NamingBox from "./NamingBox";
import Reveal from "./Reveal";
import { preloadMusic, startMusic, stopMusic } from "../../../lib/sound";
import RoomFooter from "../../../lib/rooms/RoomFooter";
import { useScrollToTopOn } from "../../../lib/rooms/useScrollToTopOn";
import { focusOnLoad } from "../../../lib/focusOnLoad";
import BusyButton from "../../../lib/ui/BusyButton";
import ui from "../../../lib/ui/ui.module.css";
import styles from "../HerName.module.css";

/** A day's play, kept in this browser so a reload (or leaving and coming back) carries on where you were. */
interface Progress {
  categories: string[];
  round: number;
  phase: "intro" | "play" | "over";
  /** When the current round's time runs out. The clock keeps going if you leave. */
  endsAt: number | null;
  /** The current round ended with Give up, not the clock. */
  gaveUp?: boolean;
  /**
   * Each round's answer, by id, once there is one: the first woman who counts ends the round. (Several in a roll call
   * begun before January 2027, when you named as many as you could: the least known is the answer.)
   */
  named: number[][];
}

/** Nobody's named yet in a round: the first woman who counts ends it. */
const NOBODY = new Set<number>();

const key = (day: string) => `her-name-roll-call-${day}`;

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

const answerIn = (w: Women, ids: number[]) => answerOf(ids.map((id) => w.byId.get(id)).filter((x): x is Woman => !!x));

/** The time now (to the quarter second), re-rendering every quarter second while `on`. */
const tick = (callback: () => void) => {
  const id = setInterval(callback, 250);
  return () => clearInterval(id);
};
const still = () => () => {};
const quarterSecond = () => Math.floor(Date.now() / 250) * 250;
function useNow(on: boolean): number {
  return useSyncExternalStore(on ? tick : still, quarterSecond);
}

/** What this browser remembers you've read: the rules since you name one woman a round, so everyone sees those once. */
const RULES = "her-name:one-a-round";
/** The first day whose roll call was played by them (few play an older day after that, and they'd just see them again). */
const RULES_SINCE = "2026-12-31";

/**
 * Whether to skip "Ready?" (the rules): only before your first roll call. This browser remembers once you've tapped
 * Start, and any roll call you've played before counts too. Not today's: it's started at the same time as this check, so
 * it may already be there.
 */
async function playedBefore(today: string): Promise<boolean> {
  if (introSeen(RULES)) return true;
  try {
    const played = (await fetchLeftovers()).some((d) => d.play && d.day !== today && d.day >= RULES_SINCE);
    if (played) rememberIntro(RULES);
    return played;
  } catch {
    return false;
  }
}

/**
 * One day's Daily roll call, played in the browser (the "room" for the shared daily page): 5 rounds of 30 seconds,
 * each a category. Name one woman in it; the first who counts is your answer, scored by how little known she is. A guess
 * that doesn't count costs nothing. Once the last round ends, it's saved, and the page shows your results.
 */
export default function RollCall({ day, onExit, onFinished }: DailyRoomProps) {
  const [women, setWomen] = useState<Women | null>(null);
  const [progress, setProgressState] = useState<Progress | null>(() => loadProgress(day));
  const [error, setError] = useState<string | null>(null);
  /** The last round's save: null while it's on its way. */
  const [saving, setSaving] = useState<"failed" | "saved" | null>(null);
  /** On the way to the results. */
  const [leaving, setLeaving] = useState(false);
  const setProgress = useCallback(
    (p: Progress | null) => {
      saveProgress(day, p);
      setProgressState(p);
    },
    [day],
  );

  useEffect(() => {
    let cancelled = false;
    loadWomen().then(
      (w) => !cancelled && setWomen(w),
      () => !cancelled && setError("Couldn't load the list of women. Check your connection and try again."),
    );
    // Been here before: straight into round 1 (once the list of women is ready), with no "Ready?".
    if (!loadProgress(day))
      Promise.all([startRollCall(day), playedBefore(day), loadWomen()]).then(
        ([categories, skip]) => {
          if (cancelled) return;
          if (categories === "finished") return onFinished();
          const named = categories.map(() => []);
          setProgress(
            skip
              ? { categories, round: 0, phase: "play", endsAt: Date.now() + ROUND_SECONDS * 1000, named }
              : { categories, round: 0, phase: "intro", endsAt: null, named },
          );
        },
        () => !cancelled && setError("Couldn't start today's roll call. Try again in a moment."),
      );
    return () => {
      cancelled = true;
    };
  }, [day, onFinished, setProgress]);

  const startRound = useCallback(
    (p: Progress, round: number) => setProgress({ ...p, round, phase: "play", endsAt: Date.now() + ROUND_SECONDS * 1000, gaveUp: false }),
    [setProgress],
  );

  const now = useNow(progress?.phase === "play");
  // A round is over once it has its answer, or its time runs out. Worked out here rather than stored, so a reload after the time's up
  // lands on the round's summary too.
  const phase =
    progress?.phase === "play" && (progress.named[progress.round].length || (progress.endsAt != null && now >= progress.endsAt))
      ? "over"
      : progress?.phase;
  const lastOver = !!progress && phase === "over" && progress.round === progress.categories.length - 1;

  useScrollToTopOn(progress && `${progress.round}:${phase}`);

  const save = useCallback(
    (p: Progress, w: Women) => {
      const answers = p.named.map((ids) => answerIn(w, ids));
      const rounds = answers.map((a, i) => ({
        category: p.categories[i],
        points: a ? TIERS[w.tierIn(p.categories[i], a)].points : 0,
        named: a ? [a.id] : [],
      }));
      return finishRollCall(day, rounds).then(
        () => {
          // For the home card's name tags.
          saveTagNames(
            day,
            pickTagNames(
              w,
              rounds.flatMap((r) => r.named),
            ),
          );
          setSaving("saved");
        },
        () => setSaving("failed"),
      );
    },
    [day],
  );

  // After the last round, save (once; "Try again" saves again after a failure).
  const saveStarted = useRef(false);
  /** The last round whose badge has stopped: until then, nothing else on the screen shows what she scored. */
  const [landed, setLanded] = useState(-1);
  useEffect(() => {
    if (!lastOver || !women || !progress || saveStarted.current) return;
    saveStarted.current = true;
    void save(progress, women);
  }, [lastOver, women, progress, save]);

  // Music from the first round's start until the last one's over, through the moments between. Its file is fetched now, so it's ready when round 1 starts.
  useEffect(() => preloadMusic("barrioBloom"), []);
  const playing = phase === "play" || (phase === "over" && !lastOver);
  useEffect(() => {
    if (!playing) return;
    startMusic("barrioBloom");
    return stopMusic;
  }, [playing]);

  if (error)
    return (
      <section className={ui.panel}>
        <p className={ui.error}>{error}</p>
        <button className={ui.btn} type="button" onClick={onExit}>
          Back
        </button>
      </section>
    );
  if (!women || !progress) return <p className={styles.loading}>Getting the list ready…</p>;

  const category = getCategory(progress.categories[progress.round]);
  const allowed = new Set(women.categories.get(category?.id ?? "") ?? []);
  const answers = progress.named.map((ids) => answerIn(women, ids));
  const answer = answers[progress.round];
  /** Each answer's tier, in its round's category. */
  const tiers = answers.map((a, i) => a && women.tierIn(progress.categories[i], a));
  const tier = tiers[progress.round];
  const points = tiers.reduce<number>((sum, t) => sum + (t === null ? 0 : TIERS[t].points), 0);
  const last = progress.round === progress.categories.length - 1;
  // This screen stays until the results are here.
  const finish = () => {
    setLeaving(true);
    saveProgress(day, null);
    onFinished();
  };
  const top = (
    <div className={styles.topBar}>
      <span className={`${ui.muted} ${styles.roundInfo}`}>
        Round {progress.round + 1} of {progress.categories.length}
      </span>
      {phase !== "intro" && (
        <div className={styles.hearts} aria-hidden="true">
          {tiers.map((t, i) => {
            const done = i < progress.round || (i === progress.round && phase === "over" && landed === i);
            return (
              <span key={i} className={!done ? (i === progress.round ? styles.now : styles.toCome) : t !== null ? "" : styles.none}>
                {done ? t !== null ? <b className={styles.heart}>{TIERS[t].heart}</b> : "–" : ""}
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
  const footer = <RoomFooter code={null} onLeave={onExit} leaveLabel="Leave" />;

  if (phase === "intro")
    return (
      <div className={`${styles.wrap} ${styles.full}`}>
        {top}
        <section className={`${ui.panel} ${styles.center}`}>
          {/* The topic stays hidden until the clock starts, so nobody gets a head start thinking of names. */}
          <span className={styles.kicker}>Daily roll call</span>
          <h2 className={`${styles.prompt} ${styles.bigPrompt}`}>Ready?</h2>
          <p className={styles.rules}>Name one woman each round, in {ROUND_SECONDS} seconds. A wrong guess costs nothing.</p>
        </section>
        <section className={ui.panel}>
          <span className={styles.kicker}>The less known, the more points</span>
          <div className={styles.tiers}>
            {TIERS.map((t, i) => (
              <div key={t.label}>
                <span>{t.group}</span>
                <span className={`${styles.badge} ${styles[`t${i}`]}`}>
                  <span className={styles.heart}>{t.heart}</span> +{t.points}
                </span>
              </div>
            ))}
          </div>
          <p className={styles.note}>Her full name or the name she's known by. Small typos are fine.</p>
        </section>
        <button
          className={`${ui.btn} ${ui.primary} ${styles.go}`}
          type="button"
          onClick={() => {
            rememberIntro(RULES);
            startRound(progress, progress.round);
          }}
        >
          Start round {progress.round + 1}
        </button>
        {footer}
      </div>
    );

  if (phase === "play") {
    const left = Math.min(ROUND_SECONDS, Math.max(0, Math.ceil(((progress.endsAt ?? now) - now) / 1000)));
    const prompt = category && promptOf(category);
    const add = (w: Woman) => setProgress({ ...progress, named: progress.named.map((ids, i) => (i === progress.round ? [w.id] : ids)) });
    return (
      <div className={`${styles.wrap} ${styles.full}`}>
        {top}
        <section className={ui.panel}>
          <div>
            <div className={styles.roundHead}>
              <div>
                <span className={styles.kicker}>{prompt?.lead}</span>
                <h2 className={styles.prompt}>{prompt?.title}</h2>
                {/* Up here rather than under the name box, where messages ("Not on the list") would replace it. */}
                {category?.note && <p className={styles.promptNote}>{category.note}</p>}
              </div>
              <div className={styles.clock}>
                <span className={`${styles.timer} ${left <= 5 ? styles.low : ""}`} aria-label={`${left} seconds left`}>
                  {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}
                </span>
                {/* Out of names: end the round now instead of waiting out the clock. */}
                <button
                  className={styles.giveUp}
                  type="button"
                  onClick={() => setProgress({ ...progress, endsAt: Date.now() - 1000, gaveUp: true })}
                >
                  Give up
                </button>
              </div>
            </div>
            <div className={styles.bar} aria-hidden="true">
              <i style={{ width: `${(100 * left) / ROUND_SECONDS}%` }} />
            </div>
          </div>
          <div className={styles.barBox}>
            <NamingBox women={women} named={NOBODY} allowed={allowed} onName={add} label={`Name a woman: ${category?.title}`} />
          </div>
        </section>
        {footer}
      </div>
    );
  }

  // Round over: who you named and what she scored, and your points so far.
  return (
    <div className={`${styles.wrap} ${styles.full}`}>
      {top}
      <section className={`${ui.panel} ${styles.center}`}>
        <Reveal
          key={progress.round}
          title={category?.title}
          name={answer ? answer.name : progress.gaveUp ? "No answer" : "Time's up!"}
          tier={tier}
          // The levels' names are about fame ("household name"), so not for an easy answer who isn't that famous.
          named={tier === answer?.tier}
          before={points - (tier === null ? 0 : TIERS[tier].points)}
          after={points}
          onLanded={() => setLanded(progress.round)}
        />
      </section>
      {last ? (
        <>
          {saving === "failed" && <p className={ui.error}>Couldn't save your roll call. Check your connection.</p>}
          <BusyButton
            className={`${ui.btn} ${ui.primary} ${styles.go}`}
            type="button"
            autoFocus={focusOnLoad()}
            busy={leaving}
            disabled={saving === null}
            onClick={() => {
              if (saving === "failed") {
                setSaving(null);
                void save(progress, women);
              } else finish();
            }}
          >
            {saving === null ? "Saving…" : saving === "failed" ? "Try again" : "See your results"}
          </BusyButton>
        </>
      ) : (
        <button
          className={`${ui.btn} ${ui.primary} ${styles.go}`}
          type="button"
          autoFocus={focusOnLoad()}
          // Straight into the next round: the intro (and its points guide) is only before the first.
          onClick={() => startRound(progress, progress.round + 1)}
        >
          Next round
        </button>
      )}
      {footer}
    </div>
  );
}
