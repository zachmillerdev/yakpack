import { useState, type CSSProperties } from "react";
import { serverNow } from "../../../lib/rooms/clock";
import styles from "./TimerBar.module.css";

interface Props {
  /** When time runs out (ms since epoch). */
  deadline: number;
  /** The full time for the question, in seconds. */
  totalSeconds: number;
}

/** The share of the time left at which the bar turns red. */
export const LOW_TIME_SHARE = 0.2;

/**
 * A bar that shrinks to nothing as time runs out and turns red near the end. It's animated with CSS from
 * the time left when it first appears, so it moves smoothly instead of ticking.
 */
export default function TimerBar(props: Props) {
  // Keyed on the deadline so each question starts a fresh animation.
  return <Bar key={props.deadline} {...props} />;
}

function Bar({ deadline, totalSeconds }: Props) {
  // Worked out once, when the bar first appears: changing these mid-animation would make it jump.
  const [style] = useState(() => {
    const totalMs = totalSeconds * 1000;
    const leftMs = Math.max(0, Math.min(totalMs, deadline - serverNow()));
    return {
      "--start": leftMs / totalMs,
      "--duration": `${leftMs}ms`,
      // Turn red once only the last 20% of the time is left.
      "--low-delay": `${Math.max(0, leftMs - totalMs * LOW_TIME_SHARE)}ms`,
    } as CSSProperties;
  });

  return (
    <div className={styles.track} role="presentation">
      <div className={styles.fill} style={style} />
    </div>
  );
}
