import { useEffect, useState } from "react";
import ui from "./ui.module.css";
import styles from "./DailyCard.module.css";

/** The daily challenge's fixed format: everyone plays the same game. */
export const DAILY_QUESTIONS = 10;
export const DAILY_SECONDS = 30;

/**
 * The daily challenge: 10 questions a day, 30 seconds each, the same for everyone. Not built yet, so the card shows what's
 * coming and its button is disabled.
 */
export default function DailyCard() {
  const now = useMinute();
  const today = new Intl.DateTimeFormat(undefined, { weekday: "long", month: "long", day: "numeric" }).format(now);

  return (
    <section className={ui.panel}>
      <h2 className={ui.panelTitle}>Daily</h2>
      <p className={ui.muted}>
        {DAILY_QUESTIONS} questions, {DAILY_SECONDS} seconds each. One try a day, see how you stack up.
      </p>
      <div className={styles.today}>
        <span className={ui.label}>Today</span>
        <span className={styles.date}>{today}</span>
      </div>
      {/* Not built yet: a "Coming soon" strip laid across the disabled Start button. */}
      <div className={styles.startWrap}>
        <button className={`${ui.btn} ${ui.primary}`} type="button" disabled aria-describedby="daily-soon">
          Start
        </button>
        <span id="daily-soon" className={styles.soon}>
          Coming soon
        </span>
      </div>
    </section>
  );
}

/** The current time, updated once a minute. */
function useMinute(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);
  return now;
}
