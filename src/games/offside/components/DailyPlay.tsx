import { useCallback, useEffect, useMemo, useState } from "react";
import type { DailyRoomProps } from "../../../lib/daily/DailyPage";
import RoomFooter from "../../../lib/rooms/RoomFooter";
import OptionPicker from "../../../lib/ui/OptionPicker";
import { STATS_SINCE, getPlayer, offsidePicks as offsideOf, questionTitle, roundOptions, teamResult } from "../data";
import { TEAM_SIZE } from "../settings";
import { dailyName, finishDaily, loadPicks, savePicks, startDaily, type ShownQuestion } from "../lib/api";
import { ordinal } from "../../../lib/ordinal";
import { EmptyPick, OFFSIDE_TOAST_MS, OffsideToast, PickHead, PickRow, RuleBar } from "./Parts";
import ui from "../../../lib/ui/ui.module.css";
import styles from "../Offside.module.css";

/**
 * One day's Daily: pick 5 players, one at a time. Each pick is final and shows its numbers as soon as it's added; the
 * limit bar fills up. An offside pick (over the limit, or not fitting the filter) is struck through, with a toast saying
 * it scores nothing. After the 5th, the team is saved and the results take over.
 */
export default function DailyPlay({ day, onExit, onFinished }: DailyRoomProps) {
  const [game, setGame] = useState<{ question: ShownQuestion; number: number } | null>(null);
  const [failed, setFailed] = useState(false);
  const [picks, setPicks] = useState<string[]>(() =>
    loadPicks(day)
      .filter((id) => getPlayer(id))
      .slice(0, TEAM_SIZE),
  );
  const [saving, setSaving] = useState<"saving" | "failed" | null>(null);
  const [fresh, setFresh] = useState<string | null>(null);
  // The latest offside pick, for the toast: a new object each time, so the toast's timer starts again.
  const [offsidePick, setOffsidePick] = useState<{ name: string } | null>(null);
  useEffect(() => {
    if (!offsidePick) return;
    const t = setTimeout(() => setOffsidePick(null), OFFSIDE_TOAST_MS);
    return () => clearTimeout(t);
  }, [offsidePick]);

  const save = useCallback(
    async (team: string[]) => {
      setSaving("saving");
      try {
        await finishDaily(day, team);
        savePicks(day, null);
        onFinished();
      } catch {
        setSaving("failed");
      }
    },
    [day, onFinished],
  );

  useEffect(() => {
    let cancelled = false;
    startDaily(day).then(
      (r) => {
        if (cancelled) return;
        if (r === "finished") {
          savePicks(day, null);
          onFinished();
          return;
        }
        setGame(r);
        // A reload after the 5th pick but before the save went through: save it now.
        const saved = loadPicks(day).filter((id) => getPlayer(id));
        if (saved.length >= TEAM_SIZE) void save(saved.slice(0, TEAM_SIZE));
      },
      () => !cancelled && setFailed(true),
    );
    return () => {
      cancelled = true;
    };
  }, [day, onFinished, save]);

  const full = picks.length === TEAM_SIZE;

  const team = useMemo(() => picks.map((id) => getPlayer(id)!), [picks]);
  const question = game?.question;
  const options = useMemo(() => (question ? roundOptions(question) : []), [question]);
  const add = (id: string) => {
    if (picks.length >= TEAM_SIZE || picks.includes(id)) return;
    const next = [...picks, id];
    setPicks(next);
    savePicks(day, next);
    setFresh(id);
    if (
      question &&
      offsideOf(
        next.map((p) => getPlayer(p)!),
        question,
      ).at(-1)
    )
      setOffsidePick({ name: getPlayer(id)!.name });
    if (next.length === TEAM_SIZE) void save(next);
  };

  if (failed) {
    return (
      <section className={ui.panel}>
        <p className={ui.error}>Couldn't load today's round. Try again in a moment.</p>
        <button className={ui.btn} type="button" onClick={onExit}>
          Back
        </button>
      </section>
    );
  }
  if (!game) {
    return (
      <section className={ui.panel}>
        <p className={ui.muted}>Loading…</p>
      </section>
    );
  }

  const q = game.question;
  const { used, offsidePicks } = teamResult(team, q);
  return (
    <div className={styles.play}>
      <div className={styles.playTop}>
        <span className={styles.kicker}>
          Pick {Math.min(picks.length + 1, TEAM_SIZE)} of {TEAM_SIZE}
        </span>
      </div>
      <div>
        <h2 className={styles.question}>{questionTitle(q)}</h2>
        <p className={styles.hint}>{STATS_SINCE}</p>
      </div>
      <RuleBar q={q} used={used} team />
      {offsidePick && <OffsideToast name={offsidePick.name} />}
      {/* The search stays put under the limit, and the team fills in below it, so the question never scrolls away. */}
      {!full && (
        <div>
          {/* The same box for every pick (it empties itself), so a phone's keyboard stays open for the next one. */}
          <OptionPicker
            list={{
              label: `Your ${ordinal(picks.length + 1)} player`,
              placeholder: `Pick your ${ordinal(picks.length + 1)} player…`,
              noMatch: "Pick a player from the list.",
              options: options,
              people: true,
            }}
            onPick={add}
            check={(id) => (picks.includes(id) ? "Already in your team." : null)}
            submitLabel="Add"
            hideLabel
            inline
            hints
            keepFocus
          />
        </div>
      )}
      <ol className={styles.picks}>
        {team.length > 0 && <PickHead q={q} />}
        {team.map((p, i) => (
          <PickRow key={p.id} n={i + 1} q={q} player={p} offside={offsidePicks[i]} fresh={fresh === p.id} />
        ))}
        {Array.from({ length: TEAM_SIZE - picks.length }, (_, i) => (
          <EmptyPick key={i} n={picks.length + i + 1} />
        ))}
      </ol>
      {saving === "saving" && <p className={ui.muted}>Saving your team…</p>}
      {saving === "failed" && (
        <div>
          <p className={ui.error}>Couldn't save your team.</p>
          <button className={`${ui.btn} ${ui.primary}`} type="button" onClick={() => void save(picks)}>
            Try again
          </button>
        </div>
      )}
      <RoomFooter
        code={null}
        label={dailyName(game.number)}
        onLeave={onExit}
        leaveLabel="Leave"
        sound={false}
        className={styles.roomFooter}
      />
    </div>
  );
}
