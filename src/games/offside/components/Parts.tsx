// Small pieces shared by Offside's screens: the question as chips, the limit bar, and a picked player's row.
import type { Question } from "../data";
import { STATS, count, penalty, penaltyRule, type Stat } from "../settings";
import styles from "../Offside.module.css";

type Shown = Pick<Question, "most" | "limited" | "limit">;

/** The question at a glance: "⚽ Most goals", "🏆 3 titles max", "5 players". */
export function QuestionChips({ q, team }: { q: Shown; team?: number }) {
  return (
    <div className={styles.chips}>
      <span className={`${styles.chip} ${styles.chipMost}`}>
        {STATS[q.most].emoji} Most {STATS[q.most].many}
      </span>
      <span className={`${styles.chip} ${styles.chipLimit}`}>
        {STATS[q.limited].emoji} {count(q.limit, q.limited)} max
      </span>
      {team && <span className={styles.chip}>{team} players</span>}
    </div>
  );
}

/**
 * The limit, the loudest thing on the screen: referee yellow, with how much of it is used, filling up as you pick. Over
 * it, flag red: "🚩 Offside!" and what it costs. A small limit is drawn as boxes, one per title or club; a big one as a bar.
 */
export function LimitBar({ q, used, team = false }: { q: Shown; used: number; team?: boolean }) {
  const over = used > q.limit;
  const cost = Math.round(penalty(used, q.limit) * 100);
  const small = q.limit > 0 && q.limit <= 12 && Math.max(used, q.limit) <= 16;
  return (
    <div className={`${styles.limit} ${over ? styles.over : ""}`} role="status">
      <div className={styles.limitHead}>
        <span className={styles.limitTitle}>{over ? "🚩 Offside!" : `${STATS[q.limited].emoji} Limit: ${count(q.limit, q.limited)}`}</span>
        <span className={styles.limitUsed}>
          {used.toLocaleString("en-US")} / {q.limit.toLocaleString("en-US")}
          {over ? ` · −${cost}%` : ""}
        </span>
      </div>
      <span className={styles.limitRule}>
        {over ? penaltyRule(q.limited, q.limit) : team ? "For your whole team" : penaltyRule(q.limited, q.limit)}
      </span>
      {small ? (
        <div className={styles.pips} aria-hidden="true">
          {Array.from({ length: Math.max(used, q.limit) }, (_, i) => (
            <i key={i} className={i < Math.min(used, q.limit) ? styles.pipOn : i >= q.limit ? styles.pipOver : ""} />
          ))}
        </div>
      ) : (
        q.limit > 0 && (
          <div className={styles.meter} aria-hidden="true">
            <i style={{ width: `${(100 * Math.min(used, q.limit)) / Math.max(used, q.limit)}%` }} />
            {over && <i className={styles.pipOver} style={{ width: `${(100 * (used - q.limit)) / used}%` }} />}
          </div>
        )
      )}
    </div>
  );
}

/** A picked player: their number in the team, name, the stat that counts and the limited one (red if it took you over). */
export function PickRow({
  n,
  name,
  most,
  limited,
  stats,
  over = false,
  fresh = false,
}: {
  n: number;
  name: string;
  most: Stat;
  limited: Stat;
  stats: Record<Stat, number>;
  over?: boolean;
  fresh?: boolean;
}) {
  return (
    <li className={`${styles.pick} ${fresh ? styles.added : ""}`}>
      <span className={styles.pickN}>{n}</span>
      <span className={styles.pickName}>{name}</span>
      <span className={styles.pickMost}>
        {stats[most].toLocaleString("en-US")} {STATS[most].emoji}
      </span>
      <span className={`${styles.pickLimited} ${over ? styles.pickLimitedOver : ""}`}>
        {stats[limited]} {STATS[limited].emoji}
      </span>
    </li>
  );
}

/** A place still to fill in the team. */
export function EmptyPick({ n }: { n: number }) {
  return (
    <li className={`${styles.pick} ${styles.empty}`}>
      <span className={styles.pickN}>{n}</span>
      <span>{ordinal(n)} player</span>
    </li>
  );
}

export const ordinal = (n: number) => `${n}${n === 1 ? "st" : n === 2 ? "nd" : n === 3 ? "rd" : "th"}`;
