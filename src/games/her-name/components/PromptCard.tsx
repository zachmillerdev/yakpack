import type { ReactNode } from "react";
import { getCategory, promptOf } from "../categories";
import ui from "../../../lib/ui/ui.module.css";
import styles from "../HerName.module.css";

interface Props {
  /** The round's category (its id). */
  category: string;
  /** Seconds left, of how many. */
  left: number;
  seconds: number;
  /** Under the clock (Give up). */
  action?: ReactNode;
  /** The name box. */
  children?: ReactNode;
}

/** A round being played: who to name, the clock and its bar, then the name box. The roll call's, and a room's. */
export default function PromptCard({ category: id, left, seconds, action, children }: Props) {
  const category = getCategory(id);
  const prompt = category && promptOf(category);
  return (
    <section className={ui.panel}>
      <div>
        <div className={styles.roundHead}>
          <div>
            <span className={styles.kicker}>{prompt?.lead}</span>
            <h2 className={styles.prompt}>{prompt?.title}</h2>
            {/* Up here rather than under the name box, where messages ("Not on the list") would replace it. */}
            {category?.note && <p className={styles.promptNote}>{category.note}</p>}
          </div>
          <div className={styles.clock}>
            <span className={`${styles.timer} ${left <= 5 ? styles.low : ""}`} aria-label={`${left} seconds left`}>
              {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}
            </span>
            {action}
          </div>
        </div>
        <div className={styles.bar} aria-hidden="true">
          <i style={{ width: `${(100 * left) / seconds}%` }} />
        </div>
      </div>
      {children && <div className={styles.barBox}>{children}</div>}
    </section>
  );
}
