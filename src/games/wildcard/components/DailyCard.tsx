import { useEffect, useState } from "react";
import { Link } from "react-router";
import type { DailyToday } from "../../../lib/apiTypes";
import { shortDate } from "../../../lib/daily/daily";
import TopPill from "../../../lib/daily/TopPill";
import { TIERS } from "../settings";
import { fetchResults, fetchToday, handName, shareResults, tierFromPoints } from "../lib/dailyApi";
import ui from "../../ballpark/components/ui.module.css";
import styles from "../Wildcard.module.css";

/** A paw, for the gold card. */
export function Paw() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <ellipse cx="12" cy="16.5" rx="5.2" ry="4.3" />
      <ellipse cx="5.2" cy="10.2" rx="2.2" ry="2.8" />
      <ellipse cx="9.4" cy="5.8" rx="2.2" ry="2.9" />
      <ellipse cx="14.6" cy="5.8" rx="2.2" ry="2.9" />
      <ellipse cx="18.8" cy="10.2" rx="2.2" ry="2.8" />
    </svg>
  );
}

/** Three fanned cards, the gold one with a paw: the Daily hand's art. */
export function Fan() {
  return (
    <div className={styles.fan} aria-hidden="true">
      <i />
      <i />
      <i>
        <Paw />
      </i>
    </div>
  );
}

/**
 * The home screen's Daily hand card: today's 5 rounds, the same for everyone. Before you play, the date and Play;
 * once played, your points, Top %, each round's points as a mini card, and Share.
 */
export default function DailyCard() {
  const [today, setToday] = useState<DailyToday | null>(null);
  const [failed, setFailed] = useState(false);
  const [shared, setShared] = useState<string | null>(null);
  const [scores, setScores] = useState<number[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchToday().then(
      (t) => !cancelled && setToday(t),
      () => !cancelled && setFailed(true),
    );
    return () => {
      cancelled = true;
    };
  }, []);

  const done = !!today?.play?.finished;
  const doneDay = done ? today?.day : undefined;
  useEffect(() => {
    if (!doneDay) return;
    let cancelled = false;
    fetchResults(doneDay).then(
      (r) => !cancelled && r.status === "finished" && setScores(r.items.map((c) => c.score)),
      () => {},
    );
    return () => {
      cancelled = true;
    };
  }, [doneDay]);

  const share = async () => {
    if (!today) return;
    const result = await shareResults(today.day);
    setShared(result === "copied" ? "Copied!" : result === "failed" ? "Couldn't share" : null);
    setTimeout(() => setShared(null), 2000);
  };

  if (failed)
    return (
      <section className={ui.panel}>
        <p className={ui.error}>Couldn't load today's hand. Try again in a moment.</p>
      </section>
    );
  const play = today?.play;
  return (
    <section className={`${ui.panel} ${styles.daily}`} aria-busy={!today}>
      <Fan />
      <div>
        <span className={styles.kicker}>{today ? shortDate(today.day) : " "}</span>
        {done && play?.total != null ? (
          <div className={styles.score}>
            {play.total} {play.top != null && <TopPill top={play.top} />}
          </div>
        ) : (
          <h2>{today ? handName(today.number) : "Daily hand"}</h2>
        )}
      </div>
      <div className={styles.dailyBody}>
        {done && scores && (
          <div className={styles.minis} aria-label="Your points in each round">
            {scores.map((s, i) => {
              const t = tierFromPoints(s);
              return (
                <span key={i} className={`${styles.mini} ${t != null ? styles[`t${t}`] : ""}`}>
                  <span className={styles.pts}>{t != null ? `+${TIERS[t].points}` : "–"}</span>
                </span>
              );
            })}
          </div>
        )}
        {!today ? (
          <button className={`${ui.btn} ${ui.primary}`} type="button" disabled>
            Loading…
          </button>
        ) : done ? (
          <div className={styles.row2}>
            <Link className={`${ui.btn} ${ui.primary}`} to={`/wildcard/daily/${today.day}`}>
              See results
            </Link>
            <button className={ui.btn} type="button" onClick={share}>
              {shared ?? "Share"}
            </button>
          </div>
        ) : (
          <Link className={`${ui.btn} ${ui.primary}`} to={`/wildcard/daily/${today.day}`}>
            {play ? "Keep playing" : "Play"}
          </Link>
        )}
        <div className={styles.cardFoot}>
          <span>{today && today.streak > 0 ? `🔥 ${today.streak}-day streak` : ""}</span>
          <Link className={styles.textLink} to="/wildcard/past-hands">
            Past hands →
          </Link>
        </div>
      </div>
    </section>
  );
}
