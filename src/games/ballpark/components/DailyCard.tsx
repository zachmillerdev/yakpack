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
      <div className={styles.head}>
        <h2 className={ui.panelTitle}>Daily</h2>
        <span className={styles.badge}>Coming soon</span>
      </div>
      <p className={ui.muted}>
        {DAILY_QUESTIONS} questions, {DAILY_SECONDS} seconds each, the same for everyone. One try a day, then see how you stack up.
      </p>
      <div className={styles.today}>
        <span className={ui.label}>Today</span>
        <span className={styles.date}>{today}</span>
        <span className={styles.next}>Next one in {untilMidnight(now)}</span>
      </div>
      <button className={`${ui.btn} ${ui.primary}`} type="button" disabled>
        Start
      </button>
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

/** "7h 12m" until local midnight. */
function untilMidnight(now: number): string {
  const midnight = new Date(now);
  midnight.setHours(24, 0, 0, 0);
  const minutes = Math.ceil((midnight.getTime() - now) / 60_000);
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
}
