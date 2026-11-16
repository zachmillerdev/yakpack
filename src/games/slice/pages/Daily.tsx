import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import type { DailyResults } from "../../../lib/apiTypes";
import { useDocumentTitle } from "../../../lib/useDocumentTitle";
import { loadName } from "../../../lib/rooms/tickets";
import { DAY_PATTERN, dailyDay, longDate, playerCount, topPercent } from "../../../lib/daily/daily";
import { fetchResults, pieName, shareResults } from "../lib/dailyApi";
import { DAILY_CATEGORIES, DAILY_LIVES, DAILY_MAX, DAILY_TIMER } from "../dailySettings";
import ui from "../../ballpark/components/ui.module.css";
import DailyCurve from "../../../lib/daily/DailyCurve";
import Room from "../components/Room";
import TopPill from "../../../lib/daily/TopPill";
import styles from "../components/Daily.module.css";
import { SliceShell } from "../Slice";

type Finished = Extract<DailyResults, { status: "finished" }>;

/**
 * /games/slice/daily/:day: one day's pie. If you haven't finished it, you play it (your own one-player room, which
 * waits for you if you leave); once it's done, your results: your score on everyone's curve, and your Top % in
 * each category.
 */
export default function Daily() {
  const { day = "" } = useParams();
  const navigate = useNavigate();
  const isToday = day === dailyDay();
  useDocumentTitle(`Daily pie · Slice`, "/icons/slice.svg");
  const [results, setResults] = useState<DailyResults | null>(null);
  const [failed, setFailed] = useState(false);
  const [started, setStarted] = useState(false);
  const valid = DAY_PATTERN.test(day);

  const load = useCallback(async () => {
    // Just finished: the save can take a moment to show up, so try a few times.
    for (let attempt = 0; attempt < 4; attempt++) {
      try {
        const r = await fetchResults(day);
        setResults(r);
        if (r.status !== "in_progress" || attempt === 3) return r;
      } catch {
        if (attempt === 3) setFailed(true);
      }
      await new Promise((ok) => setTimeout(ok, 700));
    }
    return null;
  }, [day]);

  useEffect(() => {
    if (valid) void fetchResults(day).then(setResults, () => setFailed(true));
  }, [day, valid]);

  const finished = useCallback(() => void load(), [load]);
  const exit = useCallback(() => navigate("/games/slice"), [navigate]);

  if (!valid || results?.status === "not_found" || failed) {
    return (
      <SliceShell back={{ to: "/games/slice", label: "Slice" }}>
        <section className={ui.panel}>
          <p className={failed ? ui.error : ui.muted}>
            {failed ? "Couldn't load this pie. Try again in a moment." : "There's no pie for that day."}
          </p>
          <Link className={styles.textLink} to="/games/slice/old-pies">
            See old pies →
          </Link>
        </section>
      </SliceShell>
    );
  }

  if (!results) {
    return (
      <SliceShell back={{ to: "/games/slice", label: "Slice" }}>
        <section className={ui.panel}>
          <p className={ui.muted}>Loading…</p>
        </section>
      </SliceShell>
    );
  }

  if (results.status === "finished") return <ResultsView r={results} isToday={isToday} />;

  // Not started: wait for a tap, since the first turn's clock starts as soon as the pie opens.
  if (results.status === "not_played" && !started) {
    return (
      <SliceShell back={{ to: "/games/slice", label: "Slice" }}>
        <section className={ui.panel}>
          <span className={styles.kicker}>
            {pieName(results.number)} · {longDate(results.day)}
          </span>
          <p className={ui.muted}>
            {DAILY_CATEGORIES} categories, {DAILY_TIMER} seconds a guess, {DAILY_LIVES} hearts each. The clock starts when you do.
          </p>
          <button className={`${ui.btn} ${ui.primary}`} type="button" autoFocus onClick={() => setStarted(true)}>
            Start
          </button>
        </section>
      </SliceShell>
    );
  }

  // Started, or not finished: play (or carry on).
  return (
    <SliceShell header={false}>
      <Room key={day} code="" name={loadName() || "You"} daily={day} onExit={exit} onFinished={finished} />
    </SliceShell>
  );
}

function ResultsView({ r, isToday }: { r: Finished; isToday: boolean }) {
  const [open, setOpen] = useState<number | null>(null);
  const [shared, setShared] = useState<string | null>(null);
  const players = playerCount(r.counts);
  const top = topPercent(r.counts, r.total);
  const share = async () => {
    const result = await shareResults(r.day);
    setShared(result === "copied" ? "Copied!" : result === "failed" ? "Couldn't share" : null);
    setTimeout(() => setShared(null), 2000);
  };

  return (
    <SliceShell back={{ to: "/games/slice", label: "Slice" }}>
      <div className={`${styles.resultsGrid} ${open == null ? styles.even : ""}`}>
        <section className={`${ui.panel} ${styles.summary}`}>
          <div>
            <span className={styles.kicker}>
              {pieName(r.number)} · {longDate(r.day)}
            </span>
            <div className={styles.resultsHead}>
              <div className={styles.score}>
                <span className={ui.digits}>{r.total}</span>
                <small> / {DAILY_MAX}</small>
              </div>
              <TopPill top={top} big />
            </div>
            {/* A curve of one score says nothing, so the first player just gets the note. */}
            {top != null && <DailyCurve counts={r.counts} score={r.total} max={DAILY_MAX} />}
            <p className={styles.curveNote}>
              {top == null
                ? "You're the first to play this pie. Check back later to see how you compare."
                : `Top ${top}% of ${players.toLocaleString()} players${isToday ? " so far" : ""}.`}
            </p>
          </div>
          <div className={styles.buttons}>
            <button className={`${ui.btn} ${ui.primary}`} type="button" onClick={share}>
              {shared ?? "Share"}
            </button>
            {r.gameId ? (
              <Link className={`${ui.btn} ${styles.linkBtn}`} to={`/games/slice/results/${r.gameId}`}>
                See answers
              </Link>
            ) : (
              <button className={ui.btn} type="button" disabled>
                See answers
              </button>
            )}
          </div>
        </section>

        <section className={ui.panel}>
          <span className={styles.kicker}>Category by category</span>
          <ul className={styles.cats}>
            {r.items.map((c, i) => {
              const catTop = topPercent(c.counts, c.score);
              const isOpen = open === i;
              return (
                <li key={c.id} className={styles.cat}>
                  <button className={styles.catBtn} type="button" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : i)}>
                    <span className={styles.catTitle}>{c.title}</span>
                    <span className={styles.catScore}>{c.score}</span>
                    {/* "First to play" is already at the top; no need to repeat it on every category. */}
                    {catTop != null && <TopPill top={catTop} />}
                    <span className={styles.meter} aria-hidden="true">
                      <i style={{ width: `${c.score}%` }} />
                    </span>
                  </button>
                  {isOpen && (
                    <div className={styles.catOpen}>
                      {catTop != null && <DailyCurve counts={c.counts} score={c.score} max={100} height={96} />}
                      <p className={styles.curveNote}>
                        You scored {c.score} of 100
                        {catTop != null ? `: Top ${catTop}% in this category` : ""}.
                      </p>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      </div>
      <div className={styles.foot}>
        <Link className={styles.textLink} to="/games/slice/old-pies">
          Old pies →
        </Link>
      </div>
    </SliceShell>
  );
}
