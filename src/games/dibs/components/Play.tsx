import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import type { PublicGrid } from "../protocol";
import { getTheme } from "../themes";
import { useNow } from "../lib/useRoom";
import Grid, { type Verdict } from "./Grid";
import { clock, type Toast } from "./Words";
import { keepAwake, play, prepare, startMusic, stopMusic, type SoundName } from "../../../lib/sound";
import styles from "../Dibs.module.css";

interface Props {
  grid: PublicGrid;
  /** When the clock starts. Until then, a 3-2-1 countdown with the theme, and the grid stays hidden. */
  startsAt: number;
  deadline: number;
  toast: Toast | null;
  /** How many theme words you've found: shown on the theme badge, which hops when it goes up. */
  themeCount: number;
  onWord: (word: string) => Verdict;
  /** Background music while the clock runs: the Daily, or a room you're alone in with no TV (with friends, everyone's
   * phones would play it at once; a TV plays its own). */
  music?: boolean;
  /** A TV is showing the room: it plays the countdown, last seconds and "Time's up!", so this phone only plays your words'. */
  quiet?: boolean;
}

/** The last seconds of a round: a tick each second (a double one for the last), and the clock pulses, so "Time's up!" doesn't come out of nowhere. */
export const FINAL_SECONDS = 5;

/** The last seconds' ticks, while `active` (the round's running, and this screen plays the room's sounds). */
export function useFinalTicks(msLeft: number, active: boolean): void {
  const secondsLeft = Math.ceil(msLeft / 1000);
  useEffect(() => {
    if (!active || secondsLeft <= 0 || secondsLeft > FINAL_SECONDS) return;
    play(secondsLeft === 1 ? "tickLast" : "tick");
  }, [secondsLeft, active]);
}

/** The sounds a round can make. */
const ROUND_SOUNDS: SoundName[] = [
  "letter",
  "word",
  "themeWord",
  "hiddenWord",
  "alreadyFound",
  "notWord",
  "tick",
  "tickLast",
  "start",
  "timesUp",
];

/** One round in play: the theme and clock, messages, the word being traced, and the grid. Scores wait for the end. */
export default function Play({ grid, startsAt, deadline, toast, themeCount, onWord, music = false, quiet = false }: Props) {
  const now = useNow(true);
  usePageLocked();
  // Every sound of the round recorded during the countdown, and the speaker kept awake between them (with the music
  // on a TV, a phone is otherwise silent for seconds at a time): both make a sound come out late.
  useEffect(() => {
    prepare(ROUND_SOUNDS);
    return keepAwake();
  }, []);
  // The countdown: 3, 2, 1 (a tick each), then the round starts.
  const count = now < startsAt ? Math.ceil((startsAt - now) / 1000) : 0;
  useEffect(() => {
    if (count > 0 && !quiet) play("tick");
  }, [count, quiet]);
  const started = count === 0;
  const [wasCounting] = useState(!started);
  useEffect(() => {
    if (started && wasCounting && !quiet) play("start");
  }, [started, wasCounting, quiet]);
  // Music while the clock runs (if this round has it), starting just after the "start" notes.
  const running = started && now < deadline;
  useEffect(() => {
    if (!running || !music) return;
    startMusic("musicBox", wasCounting ? 0.5 : 0);
    return stopMusic;
  }, [running, wasCounting, music]);
  // Time's up: the grid dims and stops taking words, under a big "Time's up!" (with its sound, if the clock ran out
  // while you watched, not on a reload).
  const timeUp = started && now >= deadline;
  const ranHere = useRef(false);
  useEffect(() => {
    if (running) ranHere.current = true;
    else if (timeUp && ranHere.current && !quiet) play("timesUp");
  }, [running, timeUp, quiet]);
  const [current, setCurrent] = useState("");
  // The word just sent, kept on screen for a moment: in red, shaking, if it isn't a word.
  const [sent, setSent] = useState<{ word: string; verdict: Verdict; at: number } | null>(null);
  useEffect(() => {
    if (!sent) return;
    const id = setTimeout(() => setSent(null), 600);
    return () => clearTimeout(id);
  }, [sent]);
  // A theme word (or the best word): a few of the theme's emoji (or stars) float up from the grid.
  const [burst, setBurst] = useState<{ emoji: string; at: number } | null>(null);
  useEffect(() => {
    if (!burst) return;
    const id = setTimeout(() => setBurst(null), 1100);
    return () => clearTimeout(id);
  }, [burst]);
  const send = useCallback(
    (word: string): Verdict => {
      const verdict = onWord(word);
      setSent({ word, verdict, at: Date.now() });
      if (verdict === "bad") play("notWord");
      else if (verdict === "old") play("alreadyFound");
      else if (word === grid.hidden) play("hiddenWord");
      else play(grid.themeWords.includes(word) ? "themeWord" : "word", { step: word.length });
      // A theme word or the best word: the tiles flash gold instead of green, and the burst.
      if (verdict === "good" && (word === grid.hidden || grid.themeWords.includes(word))) {
        setBurst({ emoji: word === grid.hidden ? "⭐" : (getTheme(grid.theme)?.emoji ?? "✨"), at: Date.now() });
        return "theme";
      }
      return verdict;
    },
    [onWord, grid],
  );
  const shown = timeUp ? "" : current || sent?.word || "";
  const missed = !current && sent?.verdict === "bad";
  const theme = getTheme(grid.theme);
  const left = Math.min(deadline - now, deadline - startsAt);
  useFinalTicks(left, running && !quiet);
  const final = running && left <= FINAL_SECONDS * 1000;
  return (
    <div className={styles.play}>
      <div className={styles.playHead}>
        <div
          key={themeCount}
          className={`${styles.themeBadge} ${styles.playTheme} ${themeCount ? styles.hop : ""} ${started ? "" : styles.waiting}`}
        >
          <span aria-hidden="true">{theme?.emoji}</span> {theme?.title ?? grid.theme}
          {themeCount > 0 && (
            <span className={styles.themeCount} aria-label={`${themeCount} theme ${themeCount === 1 ? "word" : "words"}`}>
              {themeCount}
            </span>
          )}
        </div>
        <div className={styles.timerBox}>
          <span
            key={final ? Math.ceil(left / 1000) : "clock"}
            className={`${styles.timer} ${left < 15_000 ? styles.low : ""} ${final ? styles.final : ""}`}
            role="timer"
            aria-label="Time left"
          >
            {clock(left)}
          </span>
        </div>
      </div>
      {!started && (
        <div className={styles.countdown} role="timer" aria-label={`Starting in ${count}`}>
          <span className={styles.countdownLabel}>This round's theme</span>
          <span className={styles.countdownTheme}>
            <span className={styles.countdownEmoji} aria-hidden="true">
              {theme?.emoji}
            </span>
            {theme?.title ?? grid.theme}
          </span>
          <span key={count} className={styles.countdownNumber} aria-hidden="true">
            {count}
          </span>
        </div>
      )}
      {/* The word being traced and the grid, in the middle of the screen. */}
      {started && (
        <div className={styles.playMiddle}>
          {/* Messages ("Too slow!", "Dibs!") in one place just above the grid, with room kept for them. */}
          <div className={styles.messageStrip} role="status">
            {toast && (
              <span key={toast.at} className={`${styles.message} ${toast.tone === "theme" ? styles.messageTheme : ""}`}>
                {toast.text.split("{word}").map((part, i) => (
                  <Fragment key={i}>
                    {i > 0 && <b className={styles.messageWord}>{toast.word?.toUpperCase()}</b>}
                    {part}
                  </Fragment>
                ))}
              </span>
            )}
          </div>
          <div key={missed ? sent?.at : "current"} className={`${styles.current} ${missed ? styles.notWord : ""}`} aria-live="polite">
            {shown}
          </div>
          <div className={`${styles.gridStage} ${timeUp ? styles.gridDone : ""}`}>
            <Grid letters={grid.letters} size={grid.size} onWord={timeUp ? undefined : send} onCurrent={setCurrent} />
            {timeUp && (
              <div className={styles.timeUp} role="status">
                <span>Time's up!</span>
              </div>
            )}
            {burst && (
              <div key={burst.at} className={styles.burst} aria-hidden="true">
                {[0, 1, 2, 3, 4].map((i) => (
                  <span key={i} className={styles[`burst${i}`]}>
                    {burst.emoji}
                  </span>
                ))}
              </div>
            )}
          </div>
          <p className={styles.typeHint}>Drag across letters, or type and press Enter.</p>
        </div>
      )}
    </div>
  );
}

/**
 * While a round is on, the page stays put:
 * - it doesn't scroll or bounce, so a drag that misses the grid doesn't move everything (the round's screen is made to
 *   fit the window, see .playScreen);
 * - a sideways swipe doesn't go back or forward a page: overscroll-behavior stops trackpad and overscroll swipes, and a
 *   spare history entry catches a back swipe (or the back button), which just stays on the round. (Safari's swipe from
 *   the left edge can't be switched off by a page: on phones the round also keeps the grid clear of that edge.)
 * - nothing on the page can be selected or long-pressed: no highlighted text, no copy or look-up menu, no grey flash on
 *   tap, and no right-click menu;
 * - two fingers don't zoom the page (pan-x pan-y in most browsers; Safari needs its gesture events cancelled).
 * Leaving on purpose goes through leaveRound, which drops the spare entry first.
 */
/** Styles set on the page while a round is on (see usePageLocked), and put back after. */
const LOCKED_STYLES = {
  "user-select": "none",
  "-webkit-user-select": "none",
  "-webkit-touch-callout": "none",
  "-webkit-tap-highlight-color": "transparent",
};

/** Safari's pinch events: cancelling them stops the page zooming. */
const SAFARI_GESTURES = ["gesturestart", "gesturechange"] as const;

function usePageLocked() {
  useEffect(() => {
    const html = document.documentElement;
    const body = document.body;
    const before = [
      html.style.overflow,
      body.style.overflow,
      html.style.overscrollBehavior,
      body.style.overscrollBehavior,
      html.style.touchAction,
    ];
    window.scrollTo(0, 0);
    html.style.overflow = "hidden";
    body.style.overflow = "hidden";
    html.style.overscrollBehavior = "none";
    body.style.overscrollBehavior = "none";
    html.style.touchAction = "pan-x pan-y";
    const noZoom = (e: Event) => e.preventDefault();
    for (const g of SAFARI_GESTURES) document.addEventListener(g, noZoom);
    const beforeSelect = Object.keys(LOCKED_STYLES).map((k) => body.style.getPropertyValue(k));
    for (const [k, v] of Object.entries(LOCKED_STYLES)) body.style.setProperty(k, v);
    window.getSelection()?.removeAllRanges();
    const noMenu = (e: Event) => e.preventDefault();
    window.addEventListener("contextmenu", noMenu);

    // The spare entry: the same page, marked, so we know it's ours.
    const guard = () => history.pushState({ ...(history.state as object | null), dibsRound: true }, "");
    const isGuard = () => !!(history.state as { dibsRound?: boolean } | null)?.dibsRound;
    // Browsers skip history entries a page added without the player doing anything (so a page can't trap Back), and a
    // round often starts without a tap of yours (the host started it). So the entry is added on your first tap or key
    // in the round, or straight away if you've just tapped (Start).
    const arm = () => {
      if (!isGuard()) guard();
    };
    const gestures = ["pointerup", "touchend", "keydown"] as const;
    const userActive = (navigator as Navigator & { userActivation?: { isActive: boolean } }).userActivation?.isActive;
    if (userActive) arm();
    for (const g of gestures) window.addEventListener(g, arm, { capture: true, passive: true });
    // A back swipe took us off it: put it back, and stay (unless we're leaving on purpose, see leaveRound).
    const onPop = () => {
      if (!leaving && !isGuard()) guard();
    };
    window.addEventListener("popstate", onPop);
    return () => {
      for (const g of gestures) window.removeEventListener(g, arm, { capture: true });
      window.removeEventListener("popstate", onPop);
      window.removeEventListener("contextmenu", noMenu);
      for (const g of SAFARI_GESTURES) document.removeEventListener(g, noZoom);
      Object.keys(LOCKED_STYLES).forEach((k, i) => body.style.setProperty(k, beforeSelect[i]));
      [html.style.overflow, body.style.overflow, html.style.overscrollBehavior, body.style.overscrollBehavior, html.style.touchAction] =
        before;
      // The round's over and we're still on the spare entry: step off it, so Back works as before.
      if (isGuard()) history.back();
    };
  }, []);
}

/** Set while leaveRound is stepping off the spare history entry, so the round doesn't put it back. */
let leaving = false;

/**
 * Leave a round on purpose (the Leave button): first step off the round's spare history entry (see usePageLocked),
 * so Back afterwards goes where it did before the round, then `go`.
 */
export function leaveRound(go: () => void): void {
  if (!(history.state as { dibsRound?: boolean } | null)?.dibsRound) {
    go();
    return;
  }
  leaving = true;
  const done = () => {
    window.removeEventListener("popstate", done);
    leaving = false;
    go();
  };
  window.addEventListener("popstate", done);
  history.back();
}
