import { useEffect, useState } from "react";
import { Link } from "react-router";
import type { DailyToday } from "../../../lib/apiTypes";
import { DAILY_CATEGORIES, DAILY_TIMER } from "../dailySettings";
import { longDate } from "../../../lib/daily/daily";
import { fetchToday, shareResults } from "../lib/dailyApi";
import { PLAYER_COLORS } from "../protocol";
import ui from "../../ballpark/components/ui.module.css";
import TopPill from "../../../lib/daily/TopPill";
import styles from "../../../lib/daily/DailyPages.module.css";
import own from "./Slice.module.css";

/**
 * The home screen's Daily pie card (today's pie), the page's hero: a big pie drawing beside (on phones, above) the rest: play it, keep going, or (once it's done) your score, results and a countdown
 * to tomorrow's. Links to Old pies, the earlier ones.
 */
export default function TodaysPie({ className = "" }: { className?: string }) {
  const [today, setToday] = useState<DailyToday | null>(null);
  const [failed, setFailed] = useState(false);
  const [shared, setShared] = useState<string | null>(null);
  const now = useMinute();

  useEffect(() => {
    let cancelled = false;
    fetchToday()
      .then((t) => !cancelled && setToday(t))
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, []);

  // A new day began while the page was open: load the new pie.
  useEffect(() => {
    if (today && now >= today.nextAt) fetchToday().then(setToday, () => {});
  }, [now, today]);

  if (failed) {
    return (
      <section className={`${ui.panel} ${styles.card} ${className}`}>
        <span className={styles.kicker}>Daily pie</span>
        <p className={ui.muted}>Couldn't load today's pie. Try again in a moment.</p>
      </section>
    );
  }

  const play = today?.play;
  const done = !!play?.finished;
  const share = async () => {
    if (!today) return;
    const result = await shareResults(today.day);
    setShared(result === "copied" ? "Copied!" : result === "failed" ? "Couldn't share" : null);
    setTimeout(() => setShared(null), 2000);
  };

  return (
    <section className={`${ui.panel} ${styles.card} ${own.hero} ${className}`} aria-busy={!today}>
      <div className={`${styles.cardHead} ${own.heroHead}`}>
        <CardPie filled={!today ? 0 : done ? 8 : 3} />
        <div className={own.heroText}>
          {/* The date on top, or once you've played, which pie it was (the score takes the title's place). */}
          <span className={`${styles.kicker} ${own.heroKicker}`}>
            {!today ? (
              <span className={own.skeleton} style={{ width: "11em" }} />
            ) : done ? (
              `Daily pie #${today.number} · Done`
            ) : (
              `${longDate(today.day)}${play ? " · In progress" : ""}`
            )}
          </span>
          {!today ? (
            // While today's pie loads: grey bars the size of the text, so the card doesn't change size.
            <h2 className={styles.cardTitle}>
              <span className={own.skeleton} style={{ width: "6em" }} aria-label="Loading today's pie" />
            </h2>
          ) : done && play?.total != null ? (
            <div className={styles.cardScore}>
              <span className={ui.digits}>{play.total}</span>
              {play.top != null && <TopPill top={play.top} />}
            </div>
          ) : (
            <h2 className={styles.cardTitle}>{today ? `Daily pie #${today.number}` : "Daily pie"}</h2>
          )}
          <span className={ui.muted}>
            {!today ? (
              <span className={own.skeleton} style={{ width: "13em" }} />
            ) : done ? (
              `Next pie in ${countdown(today.nextAt - now)}`
            ) : (
              `${DAILY_CATEGORIES} categories · ${DAILY_TIMER}s per guess`
            )}
          </span>
        </div>
      </div>

      <div className={`${styles.cardActions} ${own.heroActions}`}>
        {!today ? (
          <button className={`${ui.btn} ${ui.primary}`} type="button" disabled>
            Play
          </button>
        ) : done ? (
          <>
            <Link className={`${ui.btn} ${ui.primary} ${styles.linkBtn} ${styles.onAmber}`} to={`/slice/daily/${today.day}`}>
              See results
            </Link>
            <button className={ui.btn} type="button" onClick={share}>
              {shared ?? "Share"}
            </button>
          </>
        ) : (
          <Link className={`${ui.btn} ${ui.primary} ${styles.linkBtn} ${styles.onAmber}`} to={`/slice/daily/${today.day}`}>
            {play ? "Keep playing" : "Play"}
          </Link>
        )}
      </div>

      <div className={`${styles.cardFoot} ${own.heroFoot}`}>
        <span>
          {today && today.streak > 0 && `🔥 ${today.streak}-day streak · `}
          {today ? `${today.players.toLocaleString()} played today` : <span className={own.skeleton} style={{ width: "7em" }} />}
        </span>
        <Link className={styles.textLink} to="/slice/old-pies">
          Old pies →
        </Link>
      </div>
    </section>
  );
}

/** The time now, updated every half minute (for the countdown). */
function useMinute(): number {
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

/** A little pie with some slices taken (all of them once today's is done). */
function CardPie({ filled }: { filled: number }) {
  const sizes = [22, 18, 15, 12, 11, 9, 8, 5];
  let angle = -Math.PI / 2;
  const point = (a: number) => `${(32 + 28 * Math.cos(a)).toFixed(1)},${(32 + 28 * Math.sin(a)).toFixed(1)}`;
  return (
    <svg className={`${styles.cardPie} ${own.heroPie}`} viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="32" cy="32" r="31" fill="var(--crust)" />
      {sizes.map((v, i) => {
        const from = angle;
        angle += (v / 100) * Math.PI * 2;
        return (
          <path
            key={i}
            d={`M32,32L${point(from)}A28,28 0 0 1 ${point(angle)}Z`}
            fill={i < filled ? PLAYER_COLORS[i] : "var(--dough)"}
            stroke="#fff"
            strokeWidth="1.5"
          />
        );
      })}
    </svg>
  );
}
