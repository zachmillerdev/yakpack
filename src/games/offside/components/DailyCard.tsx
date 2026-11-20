import { useEffect, useState } from "react";
import { Link } from "react-router";
import type { DailyToday } from "../../../lib/apiTypes";
import { longDate } from "../../../lib/daily/daily";
import TopPill from "../../../lib/daily/TopPill";
import { TEAM_SIZE, count } from "../settings";
import { fetchQuestion, fetchToday, shareResults, type ShownQuestion } from "../lib/api";
import { Flag } from "./Flag";
import { QuestionChips } from "./Parts";
import ui from "../../ballpark/components/ui.module.css";
import styles from "../Offside.module.css";

/**
 * The home screen's Daily card: a pitch with the linesman's flag, today's question as chips, and Play. Once you've
 * played: your score, Top %, and See results and Share.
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
        return fetchQuestion(t.day).then((q) => !cancelled && setQuestion(q.question));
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
        <Flag className={styles.pitchFlag} light />
      </div>
      <div>
        {failed ? (
          <>
            <h2 className={styles.cardTitle}>Daily</h2>
            <p className={ui.error}>Couldn't load today's question. Try again in a moment.</p>
          </>
        ) : (
          <>
            <span className={styles.kicker}>{today ? longDate(today.day) : " "}</span>
            {done && play?.total != null && question ? (
              <div className={styles.dailyScore}>
                {count(play.total, question.most)} {play.top != null && <TopPill top={play.top} />}
              </div>
            ) : (
              <h2 className={styles.cardTitle}>{today ? `Daily Offside #${today.number}` : "Daily"}</h2>
            )}
            {question ? <QuestionChips q={question} team={TEAM_SIZE} /> : <div className={styles.chips} />}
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
          <span className={ui.muted}>
            {today && today.streak > 0 && `🔥 ${today.streak}-day streak · `}
            {today ? `${today.players.toLocaleString("en-US")} played today` : ""}
          </span>
          <Link className={styles.textLink} to="/offside/past-dailies">
            Past dailies →
          </Link>
        </div>
      </div>
    </section>
  );
}
