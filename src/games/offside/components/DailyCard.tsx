import { useEffect, useState } from "react";
import { Link } from "react-router";
import type { DailyToday } from "../../../lib/apiTypes";
import { longDate } from "../../../lib/daily/daily";
import TopPill from "../../../lib/daily/TopPill";
import { dailyName, fetchQuestion, fetchToday, shareResults, type ShownQuestion } from "../lib/api";
import { QuestionChips } from "./Parts";
import ui from "../../ballpark/components/ui.module.css";
import styles from "../Offside.module.css";

/**
 * The home screen's Daily lineup card: a pitch, today's name, and Play (the question stays hidden until you've
 * started). Once you've played: your score (just the number: the chips under it say what it counts), Top %, the
 * question as chips, and See results and Share.
 */
export default function DailyCard() {
  const [today, setToday] = useState<DailyToday | null>(null);
  const [question, setQuestion] = useState<ShownQuestion | null>(null);
  const [failed, setFailed] = useState(false);
  const [shared, setShared] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchToday()
      .then((t) => {
        if (cancelled) return;
        setToday(t);
        // The question stays hidden until you've started (it's the first thing you see on playing).
        if (t.play) return fetchQuestion(t.day).then((q) => !cancelled && setQuestion(q.question));
      })
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, []);

  const play = today?.play;
  const done = !!play?.finished;
  const share = async () => {
    if (!today) return;
    const result = await shareResults(today.day);
    setShared(result === "copied" ? "Copied!" : result === "failed" ? "Couldn't share" : null);
    setTimeout(() => setShared(null), 2000);
  };

  return (
    <section className={`${ui.panel} ${styles.dailyCard}`} aria-busy={!today && !failed}>
      <div className={styles.pitch} aria-hidden="true">
        <div className={styles.pitchCircle} />
      </div>
      {/* Beside the pitch: the date and name (or, once played, your score). Below it on a phone: the rest. */}
      <div className={styles.cardHead}>
        {failed ? (
          <h2 className={styles.cardTitle}>Daily lineup</h2>
        ) : (
          <>
            <span className={styles.kicker}>{today ? longDate(today.day) : " "}</span>
            {done && play?.total != null && question ? (
              <div className={styles.dailyScore}>
                {play.total.toLocaleString("en-US")} {play.top != null && <TopPill top={play.top} />}
              </div>
            ) : (
              <h2 className={styles.cardTitle}>{today ? dailyName(today.number) : "Daily lineup"}</h2>
            )}
          </>
        )}
      </div>
      <div className={styles.cardBody}>
        {failed ? (
          <p className={ui.error}>Couldn't load today's lineup. Try again in a moment.</p>
        ) : (
          <>
            {question && <QuestionChips q={question} />}
            <div className={styles.actions}>
              {!today ? (
                <button className={`${ui.btn} ${ui.primary}`} type="button" disabled>
                  Loading…
                </button>
              ) : done ? (
                <>
                  <Link className={`${ui.btn} ${ui.primary}`} to={`/offside/daily/${today.day}`}>
                    See results
                  </Link>
                  <button className={ui.btn} type="button" onClick={share}>
                    {shared ?? "Share"}
                  </button>
                </>
              ) : (
                <Link className={`${ui.btn} ${ui.primary}`} to={`/offside/daily/${today.day}`}>
                  {play ? "Keep picking" : "Play"}
                </Link>
              )}
            </div>
          </>
        )}
        <div className={styles.foot}>
          {/* Just the streak: how many played today took too much room on a phone. */}
          <span className={ui.muted}>{today && today.streak > 0 ? `🔥 ${today.streak}-day streak` : ""}</span>
          <Link className={styles.textLink} to="/offside/past-lineups">
            Past lineups →
          </Link>
        </div>
      </div>
    </section>
  );
}
