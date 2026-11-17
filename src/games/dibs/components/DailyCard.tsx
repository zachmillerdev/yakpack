import { useEffect, useState } from "react";
import { Link } from "react-router";
import type { DailyToday } from "../../../lib/apiTypes";
import { longDate } from "../../../lib/daily/daily";
import TopPill from "../../../lib/daily/TopPill";
import { DAILY_SECONDS } from "../settings";
import { dailyName, fetchToday, shareResults } from "../lib/api";
import ui from "../../ballpark/components/ui.module.css";
import styles from "../Dibs.module.css";

/** The home screen's Daily card: today's grid, the same for everyone. Play it, or once it's done, your points and Top %. */
export default function DailyCard() {
  const [today, setToday] = useState<DailyToday | null>(null);
  const [failed, setFailed] = useState(false);
  const [shared, setShared] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    let cancelled = false;
    fetchToday().then(
      (t) => !cancelled && setToday(t),
      () => !cancelled && setFailed(true),
    );
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, []);

  // A new day began while the page was open: load the new grid.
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
      <h2 className={styles.cardTitle}>Daily</h2>
      <p className={ui.muted}>One grid for everyone. {DAILY_SECONDS / 60} minutes.</p>
      {failed ? (
        <p className={ui.error}>Couldn't load today's grid. Try again in a moment.</p>
      ) : (
        <>
          <div className={styles.today}>
            <span className={styles.kicker}>{today ? dailyName(today.number) + (done ? " · Done" : "") : "Today"}</span>
            {done && play?.total != null ? (
              <span className={styles.date}>
                {play.total} points {play.top != null && <TopPill top={play.top} />}
              </span>
            ) : (
              <span className={styles.date}>{today ? longDate(today.day) : " "}</span>
            )}
            {today && today.streak > 0 && <span className={ui.muted}>🔥 {today.streak}-day streak</span>}
          </div>
          <div className={styles.actions}>
            {!today ? (
              <button className={`${ui.btn} ${ui.primary}`} type="button" disabled>
                Loading…
              </button>
            ) : done ? (
              <>
                <Link className={`${ui.btn} ${ui.primary}`} to={`/dibs/daily/${today.day}`}>
                  See results
                </Link>
                <button className={ui.btn} type="button" onClick={share}>
                  {shared ?? "Share"}
                </button>
              </>
            ) : (
              <Link className={`${ui.btn} ${ui.primary}`} to={`/dibs/daily/${today.day}`}>
                {play ? "Keep playing" : "Play"}
              </Link>
            )}
          </div>
        </>
      )}
      <div className={styles.foot}>
        <span className={ui.muted}>{today ? `${today.players.toLocaleString()} played` : ""}</span>
        <Link className={styles.textLink} to="/dibs/past-dailies">
          Past dailies →
        </Link>
      </div>
    </section>
  );
}
