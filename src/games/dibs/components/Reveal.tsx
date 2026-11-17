import { useEffect, useMemo, useRef, useState } from "react";
import { PLAYER_COLORS, type RoomView } from "../protocol";
import { findPath } from "../solver";
import { play } from "../../../lib/sound";
import Grid from "./Grid";
import ui from "../../ballpark/components/ui.module.css";
import styles from "../Dibs.module.css";

/** About how long the whole reveal takes, however many words there are (seconds), not counting the hidden word. */
const BUDGET_MS = 16_000;

interface Step {
  word: string;
  points: number;
  by: string;
  hidden: boolean;
  path: number[];
}

/**
 * The end of a round with friends, before the standings: every word called, lowest points first, traced on the grid
 * in the colour of whoever called dibs on it, adding to their score. It starts slowly and speeds up; the hidden word
 * comes last, after a pause. Skip jumps to the end. Nobody sees the points until now.
 */
export default function Reveal({ room, onDone }: { room: RoomView; onDone: () => void }) {
  const grid = room.grid!;
  const steps = useMemo<Step[]>(
    () =>
      room.claims
        .map((c) => ({ word: c.word, points: c.points, by: c.by, hidden: c.hidden, path: findPath(grid.letters, c.word) ?? [] }))
        .sort((a, b) => (a.hidden ? 1 : b.hidden ? -1 : a.points - b.points || a.word.localeCompare(b.word))),
    [room.claims, grid.letters],
  );
  const players = room.players;
  const [index, setIndex] = useState(-1);
  const [tiles, setTiles] = useState(0);
  const [intro, setIntro] = useState(false);
  const [scores, setScores] = useState<Record<string, number>>({});
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  }, [onDone]);

  useEffect(() => {
    let cancelled = false;
    const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
    const plain = steps.filter((s) => !s.hidden).length;
    // The time per word: about BUDGET_MS in all, from 1.5× the average down to half of it.
    const average = Math.min(900, Math.max(220, BUDGET_MS / Math.max(1, plain)));
    void (async () => {
      await wait(500);
      for (const [i, step] of steps.entries()) {
        if (cancelled) return;
        if (step.hidden) {
          setIntro(true);
          await wait(1100);
          if (cancelled) return;
          setIntro(false);
        }
        setIndex(i);
        const gap = step.hidden ? 1400 : average * (1.5 - (plain > 1 ? i / (plain - 1) : 0));
        const perTile = step.hidden ? 90 : Math.min(55, gap / (step.path.length + 2));
        for (let t = 1; t <= step.path.length; t++) {
          if (cancelled) return;
          setTiles(t);
          play("letter", { step: t - 1, volume: 0.3 });
          await wait(perTile);
        }
        setScores((s) => ({ ...s, [step.by]: (s[step.by] ?? 0) + step.points }));
        if (step.hidden) play("hiddenWord");
        // The tracing counts toward the word's time, so the whole reveal keeps to about BUDGET_MS.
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
  }, [steps]);

  const step = steps[index];
  const byId = new Map(players.map((p) => [p.id, p]));
  const colorOf = (id: string) => PLAYER_COLORS[(byId.get(id)?.color ?? 0) % PLAYER_COLORS.length];
  return (
    <section className={`${ui.panel} ${styles.reveal}`} aria-live="polite">
      <span className={styles.kicker}>Time's up! Here's who got what</span>
      <div className={styles.revealNow}>
        {intro ? (
          <span key="intro" className={styles.revealPop}>
            ⭐ And the hidden word…
          </span>
        ) : step ? (
          <span key={step.word} className={styles.revealPop}>
            <span style={{ color: colorOf(step.by) }}>
              {step.hidden && "⭐ "}
              {step.word}
            </span>
            <small>
              +{step.points} · {byId.get(step.by)?.name ?? "Someone"}
            </small>
          </span>
        ) : null}
      </div>
      <div className={styles.revealRow}>
        <Grid
          letters={grid.letters}
          size={grid.size}
          still
          trace={step && !intro ? { word: step.word, path: step.path.slice(0, tiles), color: colorOf(step.by), numbers: false } : undefined}
          className={styles.mini}
        />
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
      <button className={`${ui.btn} ${styles.small}`} type="button" onClick={() => done.current()}>
        Skip
      </button>
    </section>
  );
}
