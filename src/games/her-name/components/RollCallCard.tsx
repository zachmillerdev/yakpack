import { useEffect, useState } from "react";
import { Link } from "react-router";
import type { DailyToday } from "../../../lib/apiTypes";
import { longDate } from "../../../lib/daily/daily";
import TopPill from "../../../lib/daily/TopPill";
import { DAILY_ROUNDS, ROUND_SECONDS } from "../settings";
import { fetchToday, rollCallName, shareResults } from "../lib/dailyApi";
import ui from "../../ballpark/components/ui.module.css";
import styles from "../HerName.module.css";

/**
 * The home screen's Daily roll call card: today's 2 rounds, the same for everyone. Play it, or once it's done, your
 * points, your Top % and a countdown to tomorrow's. Links to the past roll calls.
 */
export default function RollCallCard() {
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

  // A new day began while the page was open: load the new roll call.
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
      <h2 className={styles.cardTitle}>Daily roll call</h2>
      <p className={ui.muted}>
        {DAILY_ROUNDS} rounds, {ROUND_SECONDS / 60} minutes each. One try a day.
      </p>
      {failed ? (
        <p className={ui.error}>Couldn't load today's roll call. Try again in a moment.</p>
      ) : (
        <>
          <div className={styles.today}>
            <span className={styles.kicker}>{today ? rollCallName(today.number) + (done ? " · Done" : "") : "Today"}</span>
            {done && play?.total != null ? (
              <span className={styles.date}>
                {play.total} points {play.top != null && <TopPill top={play.top} />}
              </span>
            ) : (
              <span className={styles.date}>{today ? longDate(today.day) : " "}</span>
            )}
            {done && today && <span className={ui.muted}>Next roll call in {countdown(today.nextAt - now)}</span>}
          </div>
          <div className={styles.actions}>
            {!today ? (
              <button className={`${ui.btn} ${ui.primary}`} type="button" disabled>
                Loading…
              </button>
            ) : done ? (
              <>
                <Link className={`${ui.btn} ${ui.primary}`} to={`/her-name/daily/${today.day}`}>
                  See results
                </Link>
                <button className={ui.btn} type="button" onClick={share}>
                  {shared ?? "Share"}
                </button>
              </>
            ) : (
              <Link className={`${ui.btn} ${ui.primary}`} to={`/her-name/daily/${today.day}`}>
                {play ? "Keep playing" : "Play"}
              </Link>
            )}
          </div>
        </>
      )}
      <div className={styles.foot}>
        <span className={ui.muted}>
          {today && today.streak > 0 && `🔥 ${today.streak}-day streak · `}
          {today ? `${today.players.toLocaleString()} played` : ""}
        </span>
        <Link className={styles.textLink} to="/her-name/past-roll-calls">
          Past roll calls →
        </Link>
      </div>
    </section>
  );
}

/** "8h 12m", or "12m" under an hour. */
function countdown(ms: number): string {
  const minutes = Math.max(1, Math.ceil(ms / 60_000));
  const h = Math.floor(minutes / 60);
  return h ? `${h}h ${minutes % 60}m` : `${minutes}m`;
}
