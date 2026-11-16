import { useEffect, useState } from "react";
import { Link } from "react-router";
import type { DailyToday } from "../../../lib/apiTypes";
import { DAILY_MAX, DAILY_QUESTIONS, DAILY_TIMER } from "../dailySettings";
import { longDate } from "../../../lib/daily/daily";
import { dailyName, fetchToday, shareResults } from "../lib/dailyApi";
import TopPill from "../../../lib/daily/TopPill";
import ui from "./ui.module.css";
import daily from "../../../lib/daily/DailyPages.module.css";
import styles from "./DailyCard.module.css";

/**
 * The home screen's Daily card: today's 10 questions, the same for everyone. Play it, keep going, or (once it's done)
 * your score, your Top % and a countdown to tomorrow's. Links to the past dailies.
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

  // A new day began while the page was open: load the new Daily.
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
    <section className={ui.panel} aria-busy={!today && !failed}>
      <h2 className={ui.panelTitle}>Daily</h2>
      <p className={ui.muted}>
        {DAILY_QUESTIONS} questions, {DAILY_TIMER}s each. One try a day.
      </p>

      {failed ? (
        <p className={ui.error}>Couldn't load today's Daily. Try again in a moment.</p>
      ) : (
        <>
          <div className={styles.today}>
            <span className={ui.label}>{!today ? "Today" : done ? `${dailyName(today.number)} · Done` : dailyName(today.number)}</span>
            {done && play?.total != null ? (
              <span className={styles.score}>
                <span className={ui.digits}>{play.total}</span>
                <small> / {DAILY_MAX}</small>
                {play.top != null && <TopPill top={play.top} />}
              </span>
            ) : (
              <span className={styles.date}>{today ? longDate(today.day) : " "}</span>
            )}
            {done && today && <span className={ui.muted}>Next Daily in {countdown(today.nextAt - now)}</span>}
          </div>

          <div className={daily.cardActions}>
            {!today ? (
              <button className={`${ui.btn} ${ui.primary}`} type="button" disabled>
                Loading…
              </button>
            ) : done ? (
              <>
                <Link className={`${ui.btn} ${ui.primary} ${daily.linkBtn} ${daily.onAmber}`} to={`/games/ballpark/daily/${today.day}`}>
                  See results
                </Link>
                <button className={ui.btn} type="button" onClick={share}>
                  {shared ?? "Share"}
                </button>
              </>
            ) : (
              <Link className={`${ui.btn} ${ui.primary} ${daily.linkBtn} ${daily.onAmber}`} to={`/games/ballpark/daily/${today.day}`}>
                {play ? "Keep playing" : "Play"}
              </Link>
            )}
          </div>
        </>
      )}

      <div className={daily.cardFoot}>
        <span>
          {today && today.streak > 0 && `🔥 ${today.streak}-day streak · `}
          {today ? `${today.players.toLocaleString()} played` : ""}
        </span>
        <Link className={daily.textLink} to="/games/ballpark/past-dailies">
          Past dailies →
        </Link>
      </div>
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
