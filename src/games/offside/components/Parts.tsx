// Small pieces shared by Offside's screens: the question as chips, the limit bar, and a picked player's row.
import type { Question } from "../data";
import { PENALTY_RULE, STATS, count, penalty, type Stat } from "../settings";
import styles from "../Offside.module.css";

type Shown = Pick<Question, "most" | "limited" | "limit">;

/** The question at a glance: "Most Premier League goals", "3 Premier League titles max", "5 players". */
export function QuestionChips({ q, team }: { q: Shown; team?: number }) {
  return (
    <div className={styles.chips}>
      <span className={`${styles.chip} ${styles.chipMost}`}>Most {STATS[q.most].most}</span>
      <span className={`${styles.chip} ${styles.chipLimit}`}>{count(q.limit, q.limited)} max</span>
      {team && <span className={styles.chip}>{team} players</span>}
    </div>
  );
}

/**
 * The limit, the loudest thing on the screen: referee yellow, with how much of it is used, filling up as you pick. Over
 * it, flag red: "🚩 Offside!" and what it costs. A small limit is drawn as boxes, one per title or club; a big one as a bar.
 */
export function LimitBar({ q, used = 0, team = false }: { q: Shown; used?: number; team?: boolean }) {
  // With friends, picks stay hidden until the reveal, so there's nothing to fill: just the limit and the rule.
  const meter = team;
  const over = used > q.limit;
  const cost = Math.round(penalty(used, q.limit) * 100);
  const small = q.limit > 0 && q.limit <= 12 && Math.max(used, q.limit) <= 16;
  return (
    <div className={`${styles.limit} ${over ? styles.over : ""}`} role="status">
      <span className={styles.limitTitle}>{over ? "🚩 Offside!" : `Limit: ${count(q.limit, q.limited)}`}</span>
      {/* How much is used sits beside the rule, so a long limit ("200 international caps") gets the whole line. */}
      <div className={styles.limitHead}>
        <span className={styles.limitRule}>{!over && team ? "For your whole team" : PENALTY_RULE}</span>
        {meter && (
          <span className={styles.limitUsed}>
            {used.toLocaleString("en-US")} / {q.limit.toLocaleString("en-US")}
            {over ? ` · −${cost}%` : ""}
          </span>
        )}
      </div>
      {meter &&
        (small ? (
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
        ))}
    </div>
  );
}

/** Headings over the picks: what each number is ("Career goals", "PL goals"), so rows show numbers only. */
export function PickHead({ most, limited }: { most: Stat; limited: Stat }) {
  return (
    <li className={styles.pickHead}>
      <span />
      <span />
      <span>{STATS[most].short}</span>
      <span>{STATS[limited].short}</span>
    </li>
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
      <span className={styles.pickMost}>{stats[most].toLocaleString("en-US")}</span>
      <span className={`${styles.pickLimited} ${over ? styles.pickLimitedOver : ""}`}>{stats[limited].toLocaleString("en-US")}</span>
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
