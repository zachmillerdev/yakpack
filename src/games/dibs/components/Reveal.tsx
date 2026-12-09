import { useEffect, useRef, useState } from "react";
import { PLAYER_COLORS, findersOf, type RoomView } from "../protocol";
import { findPath } from "../solver";
import { getTheme } from "../themes";
import { play } from "../../../lib/sound";
import Grid from "./Grid";
import { nameList } from "../lib/finders";
import ui from "../../ballpark/components/ui.module.css";
import styles from "../Dibs.module.css";

/** How long each word takes, tracing included (milliseconds): the same in every round, however many words. */
const WORD_MS = 700;
/** The best word gets longer: a pause before it, a slower trace, and a while to take it in. */
const BEST_INTRO_MS = 1400;
const BEST_TILE_MS = 140;
const BEST_HOLD_MS = 2200;
/** How loud each letter's knock is as a word is traced, as a share of a letter you trace yourself (a bit under: they
 * come quickly, a word after another). */
const LETTER_VOLUME = 0.7;
/** How much faster the reveal plays when the host sets it to Fast. */
export const FAST = 2;
/** The best word's tiles light up gold, whoever found it. */
const GOLD = "#f2a33a";
/** In Share, a word several players found is traced in Dibs' mint (it isn't any one player's). */
const SHARED = "#0f7a6c";

/** How long the reveal of these words takes, start to finish (milliseconds): phones wait this long while a TV plays it. */
export function revealMs(claims: RoomView["claims"]): number {
  let ms = 500 + 700;
  for (const c of claims) ms += c.hidden ? BEST_INTRO_MS + c.word.length * BEST_TILE_MS + BEST_HOLD_MS : WORD_MS;
  return ms;
}

interface Step {
  word: string;
  /** Each finder's points. */
  points: number;
  /** Who scores it: whoever called dibs, or in Share everyone who found it. */
  finders: string[];
  /** Share: only one player found it, so it scored double. */
  rare: boolean;
  hidden: boolean;
  theme: boolean;
  path: number[];
}

/**
 * The end of a round with friends, before the standings: every word called, lowest points first, traced on the grid
 * in the colour of whoever called dibs on it, adding to their score. Every word gets the same time; a theme word is
 * marked in gold, with its chime. The best word comes last and gets the stage: the card goes dark, its tiles light up
 * gold slowly, then a fanfare and a shower of stars. The host can set it to play fast (the rest of it, and later
 * reveals too), or skip to the end, for everyone. Nobody sees the points until now. `tv`: bigger, filling a TV's screen (see Tv.tsx).
 */
export default function Reveal({
  room,
  onDone,
  onSkip,
  onSpeed,
  tv = false,
}: {
  room: RoomView;
  onDone: () => void;
  onSkip?: () => void;
  /** The host's Normal / Fast toggle. */
  onSpeed?: (fast: boolean) => void;
  tv?: boolean;
}) {
  const grid = room.grid!;
  // The words to reveal, worked out once when the reveal starts. Later room updates (someone reconnecting, the host
  // changing) bring the same words in a new list: they mustn't restart the reveal, or the points it has already
  // added would be added again. (A new round is a new reveal: Room keys it by round.)
  const [steps] = useState<Step[]>(() =>
    room.claims
      .map((c) => ({
        word: c.word,
        points: c.points,
        finders: findersOf(c),
        rare: !!c.rare,
        hidden: c.hidden,
        theme: c.theme,
        path: findPath(grid.letters, c.word) ?? [],
      }))
      .sort((a, b) => (a.hidden ? 1 : b.hidden ? -1 : a.points - b.points || a.word.localeCompare(b.word))),
  );
  const players = room.players;
  const [index, setIndex] = useState(-1);
  const [tiles, setTiles] = useState(0);
  const [intro, setIntro] = useState(false);
  const [scores, setScores] = useState<Record<string, number>>({});
  const [burst, setBurst] = useState<{ emoji: string; at: number } | null>(null);
  const theme = getTheme(grid.theme);
  const themeEmoji = theme?.emoji ?? "✨";
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  }, [onDone]);
  // Read at every wait, so changed part way the rest of the words come at the new speed.
  const speed = useRef(1);
  useEffect(() => {
    speed.current = room.revealFast ? FAST : 1;
  }, [room.revealFast]);

  useEffect(() => {
    let cancelled = false;
    const wait = (ms: number) => new Promise((r) => setTimeout(r, ms / speed.current));
    void (async () => {
      await wait(500);
      for (const [i, step] of steps.entries()) {
        if (cancelled) return;
        if (step.hidden) {
          setIntro(true);
          await wait(BEST_INTRO_MS);
          if (cancelled) return;
          setIntro(false);
        }
        setIndex(i);
        const gap = step.hidden ? BEST_HOLD_MS : WORD_MS;
        const perTile = step.hidden ? BEST_TILE_MS : Math.min(70, gap / (step.path.length + 2));
        for (let t = 1; t <= step.path.length; t++) {
          if (cancelled) return;
          setTiles(t);
          play("letter", { step: t - 1, volume: LETTER_VOLUME });
          await wait(perTile);
        }
        // Skipped while the last letter was tracing: no chime after the reveal has closed.
        if (cancelled) return;
        setScores((s) => {
          const next = { ...s };
          for (const id of step.finders) next[id] = (next[id] ?? 0) + step.points;
          return next;
        });
        // A theme word gets its chime and a few of the theme's emoji; the best word, its fanfare and a shower of stars.
        if (step.hidden) play("hiddenWord");
        else if (step.theme) play("themeWord", { step: step.path.length });
        if (step.hidden || step.theme) setBurst({ emoji: step.hidden ? "⭐" : themeEmoji, at: Date.now() });
        // The tracing counts toward the word's time, so every word takes WORD_MS.
        await wait(step.hidden ? gap : Math.max(90, gap - perTile * step.path.length));
      }
      if (cancelled) return;
      play("winner");
      await wait(700);
      if (!cancelled) done.current();
    })();
    return () => {
      cancelled = true;
    };
  }, [steps, themeEmoji]);

  useEffect(() => {
    if (!burst) return;
    const id = setTimeout(() => setBurst(null), 1300);
    return () => clearTimeout(id);
  }, [burst]);

  const step = steps[index];
  const byId = new Map(players.map((p) => [p.id, p]));
  const colorOf = (id: string) => PLAYER_COLORS[(byId.get(id)?.color ?? 0) % PLAYER_COLORS.length];
  const nameOf = (id: string) => byId.get(id)?.name ?? "Someone";
  const namesOf = (ids: string[]) => nameList(ids.map(nameOf));
  // A word one player found is in their colour; one several found (in Share) isn't anyone's.
  const stepColor = (s: Step) => (s.finders.length > 1 ? SHARED : colorOf(s.finders[0]));
  // The best word has the stage to itself: the card goes dark, and its tiles light up gold.
  const best = intro || !!step?.hidden;
  return (
    <section className={`${ui.panel} ${styles.reveal} ${best ? styles.revealBest : ""} ${tv ? styles.revealTv : ""}`} aria-live="polite">
      <span className={styles.kicker}>{best ? "And finally" : "Time's up! Here's who got what"}</span>
      <div className={styles.revealNow}>
        {intro ? (
          <span key="intro" className={styles.bestIntro}>
            ⭐ The best word…
          </span>
        ) : step?.hidden ? (
          <span key={step.word} className={styles.bestPop}>
            <b className={styles.bestWord}>
              ⭐ {step.word} <em>+{step.points}</em>
            </b>
            <small>
              {step.finders.map((id) => (
                <span key={id} className={styles.dot} style={{ background: colorOf(id) }} aria-hidden="true" />
              ))}{" "}
              {namesOf(step.finders)} found it
            </small>
          </span>
        ) : step ? (
          <span key={step.word} className={styles.revealPop}>
            <span style={{ color: stepColor(step) }}>{step.word}</span>
            <small>
              +{step.points}
              {step.finders.length > 1 && " each"} · {namesOf(step.finders)}
            </small>
            {(step.rare || step.theme) && (
              <span className={styles.revealTags}>
                {step.rare && <span className={styles.revealTheme}>Only {nameOf(step.finders[0])} ×2</span>}
                {step.theme && (
                  <span className={styles.revealTheme}>
                    <span aria-hidden="true">{theme?.emoji}</span> Theme word ×2
                  </span>
                )}
              </span>
            )}
          </span>
        ) : null}
      </div>
      <div className={styles.revealRow}>
        <div className={`${styles.gridStage} ${styles.revealStage}`}>
          <Grid
            letters={grid.letters}
            size={grid.size}
            still
            trace={
              step && !intro
                ? {
                    word: step.word,
                    path: step.path.slice(0, tiles),
                    color: step.hidden ? GOLD : stepColor(step),
                    numbers: false,
                    glow: step.theme && !step.hidden,
                  }
                : undefined
            }
            className={styles.mini}
          />
          {burst && (
            <div key={burst.at} className={`${styles.burst} ${burst.emoji === "⭐" ? styles.burstBig : ""}`} aria-hidden="true">
              {[0, 1, 2, 3, 4].map((i) => (
                <span key={i} className={styles[`burst${i}`]}>
                  {burst.emoji}
                </span>
              ))}
            </div>
          )}
        </div>
        <ol className={styles.revealScores}>
          {players.map((p) => (
            <li key={p.id}>
              <span className={styles.dot} style={{ background: PLAYER_COLORS[p.color % PLAYER_COLORS.length] }} aria-hidden="true" />
              <span>{p.name}</span>
              <b key={scores[p.id] ?? 0} className={styles.revealBump}>
                {scores[p.id] ?? 0}
              </b>
            </li>
          ))}
        </ol>
      </div>
      {/* Only the host can change the speed or skip it, and it does so for everyone (the room tells every player). */}
      <RevealButtons fast={room.revealFast} onSpeed={onSpeed} onSkip={onSkip} />
    </section>
  );
}

/** The host's controls for the reveal, here or (with a TV) on the phone: Normal / Fast, and Skip. */
export function RevealButtons({ fast, onSpeed, onSkip }: { fast: boolean; onSpeed?: (fast: boolean) => void; onSkip?: () => void }) {
  if (!onSpeed && !onSkip) return null;
  return (
    <div className={styles.revealButtons}>
      {onSpeed && (
        <div className={styles.speed} role="group" aria-label="Reveal speed">
          {[false, true].map((f) => (
            <button key={String(f)} type="button" aria-pressed={fast === f} onClick={() => fast !== f && onSpeed(f)}>
              {f ? "Fast" : "Normal"}
            </button>
          ))}
        </div>
      )}
      {onSkip && (
        <button className={`${ui.btn} ${styles.small}`} type="button" onClick={onSkip}>
          Skip
        </button>
      )}
    </div>
  );
}
