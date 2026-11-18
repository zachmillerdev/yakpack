import { useCallback, useEffect, useRef, useState } from "react";
import type { DailyRoomProps } from "../../../lib/daily/DailyPage";
import { DAILY_SECONDS, MIN_WORD, pointsFor } from "../settings";
import type { PublicGrid } from "../protocol";
import { finishDaily, loadProgress, saveProgress, startDaily } from "../lib/api";
import type { Verdict } from "./Grid";
import Play from "./Play";
import SoundToggle from "../../ballpark/components/SoundToggle";
import { useToast } from "./Words";
import ui from "../../ballpark/components/ui.module.css";
import styles from "../Dibs.module.css";

/**
 * Playing one day's Daily, in the browser: one 5×5 grid, 2 minutes. Every word you find is yours. The clock starts on
 * the first visit and keeps running (a reload carries on where you were). When it runs out, the words
 * are saved and the server works out the points.
 */
export default function DailyPlay({ day, onExit, onFinished }: DailyRoomProps) {
  const [grid, setGrid] = useState<PublicGrid | null>(null);
  const [number, setNumber] = useState(0);
  const [startedAt, setStartedAt] = useState(0);
  const [found, setFound] = useState<string[]>([]);
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [toast, showToast] = useToast();
  const finishing = useRef(false);

  useEffect(() => {
    let cancelled = false;
    startDaily(day).then(
      (r) => {
        if (cancelled) return;
        if (r === "finished") {
          saveProgress(day, null);
          onFinished();
          return;
        }
        const saved = loadProgress(day) ?? { startedAt: Date.now(), found: [] };
        saveProgress(day, saved);
        setGrid(r.grid);
        setNumber(r.number);
        setStartedAt(saved.startedAt);
        setFound(saved.found.filter((w) => r.grid.words.includes(w)));
      },
      () => !cancelled && setFailed(true),
    );
    return () => {
      cancelled = true;
    };
  }, [day, onFinished]);

  const finish = useCallback(
    async (words: string[]) => {
      if (finishing.current) return;
      finishing.current = true;
      setSaving(true);
      try {
        await finishDaily(day, words);
        saveProgress(day, null);
        onFinished();
      } catch {
        finishing.current = false;
        setSaving(false);
        setFailed(true);
      }
    },
    [day, onFinished],
  );

  // Time's up.
  const deadline = startedAt + DAILY_SECONDS * 1000;
  useEffect(() => {
    if (!grid || finishing.current) return;
    const id = setTimeout(() => void finish(found), Math.max(0, deadline - Date.now()));
    return () => clearTimeout(id);
  }, [grid, deadline, found, finish]);

  const onWord = useCallback(
    (word: string): Verdict => {
      if (!grid || finishing.current) return "bad";
      if (word.length < MIN_WORD) {
        showToast(`Words need ${MIN_WORD}+ letters`);
        return "bad";
      }
      if (found.includes(word)) {
        showToast("{word} already found", word);
        return "old";
      }
      if (!grid.words.includes(word)) {
        showToast("{word} isn't in our word list", word);
        return "bad";
      }
      const next = [word, ...found];
      setFound(next);
      saveProgress(day, { startedAt, found: next });
      const hidden = word === grid.hidden;
      const theme = grid.themeWords.includes(word);
      const pts = pointsFor(word, { theme, hidden });
      showToast(hidden ? `⭐ {word} The best word! +${pts}` : theme ? `{word} Theme word! +${pts}` : `{word} +${pts}`, word);
      return "good";
    },
    [grid, found, day, startedAt, showToast],
  );

  if (failed || !grid) {
    return (
      <section className={ui.panel}>
        <p className={failed ? ui.error : ui.muted}>
          {failed ? "Couldn't load or save the Daily. Try again in a moment." : "Shuffling the letters…"}
        </p>
        {failed && (
          <button className={ui.btn} type="button" onClick={onExit}>
            Back
          </button>
        )}
      </section>
    );
  }

  if (saving) {
    return (
      <section className={ui.panel}>
        <p className={ui.muted}>Time! Adding up your points…</p>
      </section>
    );
  }

  const words = found.map((w) => ({
    word: w,
    points: pointsFor(w, { theme: grid.themeWords.includes(w), hidden: w === grid.hidden }),
    theme: grid.themeWords.includes(w),
    hidden: w === grid.hidden,
  }));
  const total = words.reduce((s, w) => s + w.points, 0);
  return (
    <div className={`${styles.roomColumn} ${styles.playScreen}`}>
      <Play
        grid={grid}
        kicker={`Daily #${number}`}
        scores={
          <div className={styles.scores}>
            <span className={styles.score}>
              {total} {total === 1 ? "point" : "points"} · {found.length} {found.length === 1 ? "word" : "words"}
            </span>
          </div>
        }
        deadline={deadline}
        words={words}
        toast={toast}
        onWord={onWord}
      />
      {/* The Daily's number, sound on or off, and Leave, at the bottom like a room's. */}
      <div className={styles.roomFooter}>
        <span>
          Daily <span className={styles.code}>#{number}</span>
        </span>
        <SoundToggle />
        <button className={`${ui.btn} ${styles.leave}`} type="button" onClick={onExit} title="The clock keeps running while you're away.">
          Leave
        </button>
      </div>
    </div>
  );
}
