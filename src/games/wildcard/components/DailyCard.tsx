import { useEffect, useState } from "react";
import { Link } from "react-router";
import type { DailyToday } from "../../../lib/apiTypes";
import TopPill from "../../../lib/daily/TopPill";
import { TIERS } from "../settings";
import { fetchResults, fetchToday, handName, shareResults, tierFromPoints } from "../lib/dailyApi";
import ui from "../../ballpark/components/ui.module.css";
import styles from "../Wildcard.module.css";

/**
 * Five cards held in a fan: face down (no `tiers`), or your hand face up, each card in its tier's color with its
 * points in the corner (null: a round with no answer).
 */
export function HeldHand({ tiers }: { tiers?: (number | null)[] | null }) {
  return (
    <div className={styles.held} aria-hidden="true">
      {[0, 1, 2, 3, 4].map((i) => {
        if (!tiers) return <i key={i} />;
        const t = tiers[i];
        return (
          <i key={i} className={`${styles.up} ${t != null ? styles[`t${t}`] : styles.blank}`}>
            <b>{t != null ? TIERS[t].points : 0}</b>
          </i>
        );
      })}
    </div>
  );
}

/**
 * The home screen's Daily hand card: today's 5 rounds, the same for everyone. Before you play, the hand face down and
 * Play; once played, your hand face up, your points, Top %, See results and Share.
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
  const tiers = done && scores ? scores.map(tierFromPoints) : null;
  return (
    <section className={`${ui.panel} ${styles.daily}`} aria-busy={!today}>
      <div className={styles.dailyHand}>
        <HeldHand tiers={tiers} />
      </div>
      <div className={styles.dailyHead}>
        <h2>{today ? handName(today.number) : "Daily hand"}</h2>
        {done && play?.total != null && (
          <>
            <div className={styles.dailyScore}>
              {play.total}
              <span>points</span>
            </div>
            {play.top != null && <TopPill top={play.top} />}
          </>
        )}
      </div>
      <div className={styles.dailyAct}>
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
        {/* Past hands on its own is centered under Play. */}
        <div className={`${styles.cardFoot} ${today && today.streak > 0 ? "" : styles.solo}`}>
          {today && today.streak > 0 && <span>{`🔥 ${today.streak}-day streak`}</span>}
          <Link className={styles.textLink} to="/wildcard/past-hands">
            Past hands
          </Link>
        </div>
      </div>
    </section>
  );
}
