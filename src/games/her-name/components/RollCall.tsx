import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { DailyRoomProps } from "../../../lib/daily/DailyPage";
import { getCategory, levelOf, promptLead } from "../categories";
import { DAILY_ROUNDS, ROUND_SECONDS, TIERS } from "../settings";
import { loadWomen, type Woman, type Women } from "../women";
import { LEVEL_NAMES, fetchLeftovers, fetchWoman, finishRollCall, startRollCall, type FeaturedWoman } from "../lib/dailyApi";
import { introSeen, rememberIntro } from "../../../lib/daily/intro";
import { pickTagNames, saveTagNames } from "../lib/cardNames";
import NamingBox, { NamedList, TierBadge, lifespan } from "./NamingBox";
import { WomanCard } from "./WomanOfTheDay";
import { startMusic, stopMusic } from "../../../lib/sound";
import SoundToggle from "../../ballpark/components/SoundToggle";
import ui from "../../ballpark/components/ui.module.css";
import styles from "../HerName.module.css";

/** Focus a button (so Enter goes on) without scrolling to it: on a short screen, the top of the page stays in view. */
const focusInPlace = (button: HTMLButtonElement | null) => button?.focus({ preventScroll: true });

/** A day's play, kept in this browser so a reload (or leaving and coming back) carries on where you were. */
interface Progress {
  categories: string[];
  round: number;
  phase: "intro" | "play" | "over";
  /** When the current round's time runs out. The clock keeps going if you leave. */
  endsAt: number | null;
  /** Each round's women, by id, in the order named. */
  named: number[][];
}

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

const pointsOf = (women: Woman[]) => women.reduce((sum, w) => sum + TIERS[w.tier].points, 0);
const womenOf = (w: Women, ids: number[]) => ids.map((id) => w.byId.get(id)).filter((x): x is Woman => !!x);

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

/**
 * Whether to skip "Ready?" (the rules): only before your first roll call. This browser remembers once you've tapped
 * Start, and any roll call you've played before counts too.
 */
async function playedBefore(): Promise<boolean> {
  if (introSeen("her-name")) return true;
  try {
    const played = (await fetchLeftovers()).some((d) => d.play);
    if (played) rememberIntro("her-name");
    return played;
  } catch {
    return false;
  }
}

/**
 * One day's Daily roll call, played in the browser (the "room" for the shared daily page): 3 rounds of 2 minutes,
 * each a category; name as many women in it as you can, scoring by how well known each is. After each round, the
 * most famous ones you missed. Once the last round ends, it's saved, and the page shows your results.
 */
export default function RollCall({ day, onExit, exitLabel, onFinished }: DailyRoomProps) {
  const [women, setWomen] = useState<Women | null>(null);
  const [progress, setProgressState] = useState<Progress | null>(() => loadProgress(day));
  const [error, setError] = useState<string | null>(null);
  /** The last round's save: null while it's on its way. */
  const [saving, setSaving] = useState<"failed" | "saved" | null>(null);
  /** The day's Woman of the day, read once it's saved (undefined until then; null if there's none to show). */
  const [featured, setFeatured] = useState<{ woman: FeaturedWoman; named: number; players: number } | null | undefined>(undefined);
  /** On her screen, between the last round and the results. */
  const [showWoman, setShowWoman] = useState(false);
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
      Promise.all([startRollCall(day), playedBefore(), loadWomen()]).then(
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
    (p: Progress, round: number) => setProgress({ ...p, round, phase: "play", endsAt: Date.now() + ROUND_SECONDS * 1000 }),
    [setProgress],
  );

  const now = useNow(progress?.phase === "play");
  // A round is over once its time runs out. Worked out here rather than stored, so a reload after the time's up
  // lands on the round's summary too.
  const phase = progress?.phase === "play" && progress.endsAt != null && now >= progress.endsAt ? "over" : progress?.phase;
  const lastOver = !!progress && phase === "over" && progress.round === progress.categories.length - 1;

  const save = useCallback(
    (p: Progress, w: Women) => {
      const rounds = p.named.map((ids) => ({ points: pointsOf(womenOf(w, ids)), named: ids }));
      return finishRollCall(day, rounds).then(
        () => {
          // For the home card's name tags.
          saveTagNames(day, pickTagNames(w, p.named.flat()));
          // Then the Woman of the day, if the day has one (old days don't): her screen comes before the results.
          return fetchWoman(day)
            .then(
              (r) => setFeatured(r.woman ? { woman: r.woman, named: r.named, players: r.players } : null),
              () => setFeatured(null),
            )
            .finally(() => setSaving("saved"));
        },
        () => setSaving("failed"),
      );
    },
    [day],
  );

  // After the last round, save (once; "Try again" saves again after a failure).
  const saveStarted = useRef(false);
  useEffect(() => {
    if (!lastOver || !women || !progress || saveStarted.current) return;
    saveStarted.current = true;
    void save(progress, women);
  }, [lastOver, women, progress, save]);

  // Music while a round's clock runs.
  const playing = phase === "play";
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
  const named = womenOf(women, progress.named[progress.round]);
  const last = progress.round === progress.categories.length - 1;
  const level = levelOf(progress.categories[progress.round]);
  const finish = () => {
    setProgress(null);
    onFinished();
  };
  const top = (
    <div className={styles.topBar}>
      <button className={`${styles.back} ${styles.backBtn}`} type="button" onClick={onExit}>
        ← {exitLabel}
      </button>
      <div className={styles.topTools}>
        <span className={ui.muted}>
          {!showWoman && (
            <>
              <span className={`${styles.levelTag} ${styles[level]}`}>{LEVEL_NAMES[level]}</span> · Round {progress.round + 1} of{" "}
              {progress.categories.length}
            </>
          )}
        </span>
        <SoundToggle className={styles.sound} />
      </div>
    </div>
  );

  if (phase === "intro")
    return (
      <div className={`${styles.wrap} ${styles.full}`}>
        {top}
        <section className={`${ui.panel} ${styles.center}`}>
          {/* The topic stays hidden until the clock starts, so nobody gets a head start thinking of names. */}
          <span className={styles.kicker}>Daily roll call</span>
          <h2 className={`${styles.prompt} ${styles.bigPrompt}`}>Ready?</h2>
          <p className={ui.muted}>
            {DAILY_ROUNDS} rounds, {ROUND_SECONDS / 60} minutes each. Name as many as you can.
          </p>
        </section>
        <section className={ui.panel}>
          <span className={styles.kicker}>Points</span>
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
          className={`${ui.btn} ${ui.primary}`}
          type="button"
          onClick={() => {
            rememberIntro("her-name");
            startRound(progress, progress.round);
          }}
        >
          Start round {progress.round + 1}
        </button>
      </div>
    );

  if (phase === "play") {
    const left = Math.min(ROUND_SECONDS, Math.max(0, Math.ceil(((progress.endsAt ?? now) - now) / 1000)));
    const add = (w: Woman) => {
      const rounds = progress.named.map((ids, i) => (i === progress.round ? [...ids, w.id] : ids));
      setProgress({ ...progress, named: rounds });
    };
    return (
      <div className={`${styles.wrap} ${styles.full}`}>
        {top}
        <section className={`${ui.panel} ${styles.topCard}`}>
          <div className={styles.barTitle}>
            <div className={styles.roundHead}>
              <div>
                <span className={styles.kicker}>{category ? promptLead(category) : "Name women who are"}</span>
                <h2 className={styles.prompt}>{category?.title}</h2>
              </div>
              <div className={styles.clock}>
                <span className={`${styles.timer} ${left <= 15 ? styles.low : ""}`} aria-label={`${left} seconds left`}>
                  {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}
                </span>
                {/* Out of names: end the round now instead of waiting out the clock. */}
                <button className={styles.giveUp} type="button" onClick={() => setProgress({ ...progress, endsAt: Date.now() - 1000 })}>
                  Give up
                </button>
              </div>
            </div>
            <div className={styles.bar} aria-hidden="true">
              <i style={{ width: `${(100 * left) / ROUND_SECONDS}%` }} />
            </div>
          </div>
          <div className={styles.barBox}>
            <NamingBox
              women={women}
              named={new Set(progress.named[progress.round])}
              allowed={allowed}
              onName={add}
              label={`Name a woman: ${category?.title}`}
            >
              {category?.note}
            </NamingBox>
          </div>
          <div className={`${styles.stats} ${styles.barStats}`}>
            <div className={styles.stat}>
              <b>{pointsOf(named)}</b>
              <span>points</span>
            </div>
            <div className={styles.stat}>
              <b>{named.length}</b>
              <span>named</span>
            </div>
            <div className={styles.stat}>
              <b>{named.filter((w) => w.tier === 3).length}</b>
              <span>deep cuts</span>
            </div>
          </div>
        </section>
        <div>
          {named.length > 0 && <p className={styles.listHead}>Newest first</p>}
          <NamedList women={named.map((_, i) => named[named.length - 1 - i])} wide fresh renderBadge={(w) => <TierBadge woman={w} />} />
        </div>
      </div>
    );
  }

  if (showWoman && featured) {
    const namedHer = progress.named.some((ids) => ids.includes(featured.woman.id));
    return (
      <div className={`${styles.wrap} ${styles.full}`}>
        {top}
        <div className={styles.wotdScreen}>
          <WomanCard woman={featured.woman} namedHer={namedHer} named={featured.named} players={featured.players} big />
          <button className={`${ui.btn} ${ui.primary}`} type="button" onClick={finish} ref={focusInPlace}>
            See your results
          </button>
        </div>
      </div>
    );
  }

  // Round over: your score, the most famous ones you missed, and your deepest cut.
  const namedIds = new Set(progress.named[progress.round]);
  const misses = [...allowed]
    .sort((a, b) => a - b)
    .filter((rank) => !namedIds.has(women.all[rank].id))
    .slice(0, 5)
    .map((rank) => women.all[rank]);
  const deepest = named.reduce<Woman | null>((best, w) => (!best || w.rank > best.rank ? w : best), null);
  return (
    <div className={`${styles.wrap} ${styles.full}`}>
      {top}
      <section className={`${ui.panel} ${styles.center}`}>
        <span className={styles.kicker}>Time's up!</span>
        <p className={styles.bigScore}>{pointsOf(named)} points</p>
        <p className={ui.muted}>
          {named.length} named · {category?.title}
        </p>
      </section>
      {misses.length > 0 && (
        <section className={ui.panel}>
          <span className={styles.kicker}>Biggest misses</span>
          <div className={styles.chips}>
            {misses.map((w) => (
              <span key={w.id} className={`${styles.chip} ${styles.miss}`}>
                {w.name}
              </span>
            ))}
          </div>
          <p className={styles.note}>The best-known ones you didn't name</p>
        </section>
      )}
      {deepest && (
        <section className={ui.panel}>
          <span className={styles.kicker}>Your deepest cut</span>
          <div className={styles.deepest}>
            <b>{deepest.name}</b>
            <TierBadge woman={deepest} />
          </div>
          {lifespan(deepest) && <p className={styles.note}>{lifespan(deepest)}</p>}
        </section>
      )}
      {last ? (
        <>
          {saving === "failed" && <p className={ui.error}>Couldn't save your roll call. Check your connection.</p>}
          <button
            className={`${ui.btn} ${ui.primary}`}
            type="button"
            disabled={saving === null}
            onClick={() => {
              if (saving === "failed") {
                setSaving(null);
                void save(progress, women);
              } else if (featured) {
                setShowWoman(true);
                window.scrollTo(0, 0);
              } else finish();
            }}
          >
            {saving === null ? "Saving…" : saving === "failed" ? "Try again" : featured ? "Next" : "See your results"}
          </button>
        </>
      ) : (
        <button
          className={`${ui.btn} ${ui.primary}`}
          type="button"
          // Straight into the next round: the intro (and its points guide) is only before the first.
          onClick={() => startRound(progress, progress.round + 1)}
        >
          Start round {progress.round + 2}
        </button>
      )}
    </div>
  );
}
