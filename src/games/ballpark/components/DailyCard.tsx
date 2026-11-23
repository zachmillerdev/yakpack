import { useEffect, useState } from "react";
import { Link } from "react-router";
import type { DailyToday } from "../../../lib/apiTypes";
import { DAILY_TIMER, QUESTION_MAX, dailyQuestions } from "../dailySettings";
import { longDate } from "../../../lib/daily/daily";
import { fetchToday, shareResults } from "../lib/dailyApi";
import TopPill from "../../../lib/daily/TopPill";
import ui from "./ui.module.css";
import daily from "../../../lib/daily/DailyPages.module.css";
import styles from "./DailyCard.module.css";
import { FieldArt } from "./AtBatField";

/**
 * The home screen's Daily card: today's questions, the same for everyone. Play it, keep going, or (once it's done)
 * your score, your Top % and a countdown to tomorrow's. Links to the past lineups.
 */
export default function DailyCard() {
  const [today, setToday] = useState<DailyToday | null>(null);
  const [failed, setFailed] = useState(false);
  const [shared, setShared] = useState<string | null>(null);
  const now = useHalfMinute();

  useEffect(() => {
    let cancelled = false;
    fetchToday()
      .then((t) => !cancelled && setToday(t))
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, []);

  // A new day began while the page was open: load the new lineup.
  useEffect(() => {
    if (today && now >= today.nextAt) fetchToday().then(setToday, () => {});
  }, [now, today]);

  const play = today?.play;
  const done = !!play?.finished;
  const share = async () => {
    if (!today) return;
    const result = await shareResults(today.day);
    setShared(result === "copied" ? "Copied!" : result === "failed" ? "Couldn't share" : null);
    setTimeout(() => setShared(null), 2000);
  };

  return (
    <section className={`${ui.panel} ${styles.card}`} aria-busy={!today && !failed}>
      <FieldArt className={styles.art} />
      {failed ? (
        <>
          <h2 className={`${ui.panelTitle} ${styles.title}`}>Daily lineup</h2>
          <p className={ui.error}>Couldn't load today's lineup. Try again in a moment.</p>
        </>
      ) : (
        <div className={styles.body}>
          <div className={styles.text}>
            {/* The lineup's name as the title; once played, your score under it. */}
            <h2 className={`${ui.panelTitle} ${styles.title}`}>
              {!today ? "Daily lineup" : done ? `Lineup #${today.number} · Done` : `Daily lineup #${today.number}`}
            </h2>
            {done && today && play?.total != null ? (
              <span className={styles.score}>
                <span className={ui.digits}>{play.total}</span>
                <small> / {dailyQuestions(today.day) * QUESTION_MAX}</small>
                {play.top != null && <TopPill top={play.top} />}
              </span>
            ) : (
              <p className={styles.date}>{today ? longDate(today.day) : "\u00a0"}</p>
            )}
            <p className={`${ui.muted} ${styles.meta}`}>
              {done && today
                ? `Next lineup in ${countdown(today.nextAt - now)}`
                : `${dailyQuestions(today?.day ?? "")} questions, ${DAILY_TIMER}s each. One try a day.`}
            </p>
          </div>

          <div className={styles.side}>
            <div className={`${daily.cardActions} ${styles.actions}`}>
              {!today ? (
                <button className={`${ui.btn} ${ui.primary}`} type="button" disabled>
                  Play
                </button>
              ) : done ? (
                <>
                  <Link className={`${ui.btn} ${ui.primary} ${daily.linkBtn} ${daily.onAmber}`} to={`/ballpark/daily/${today.day}`}>
                    See results
                  </Link>
                  <button className={ui.btn} type="button" onClick={share}>
                    {shared ?? "Share"}
                  </button>
                </>
              ) : (
                <Link className={`${ui.btn} ${ui.primary} ${daily.linkBtn} ${daily.onAmber}`} to={`/ballpark/daily/${today.day}`}>
                  {play ? "Keep playing" : "Play"}
                </Link>
              )}
            </div>
            <div className={`${daily.cardFoot} ${styles.foot}`}>
              <span>
                {today && today.streak > 0 && `🔥 ${today.streak}-day streak · `}
                {today ? `${today.players.toLocaleString()} played` : ""}
              </span>
              <Link className={daily.textLink} to="/ballpark/past-lineups">
                Past lineups →
              </Link>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

/** The time now, updated every half minute (for the countdown). */
function useHalfMinute(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);
  return now;
}

/** "8h 12m", or "12m" under an hour. */
function countdown(ms: number): string {
  const minutes = Math.max(1, Math.ceil(ms / 60_000));
  const h = Math.floor(minutes / 60);
  return h ? `${h}h ${minutes % 60}m` : `${minutes}m`;
}
