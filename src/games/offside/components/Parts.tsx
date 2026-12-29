// Small pieces shared by Offside's screens: the question as chips, the rule bar, and a picked player's row.
import { ordinal } from "../../../lib/ordinal";
import {
  bestSeasonName,
  filterOf,
  getPlayer,
  ruleCell,
  ruleHeading,
  ruleText,
  pickFits,
  questionTitle,
  statOf,
  type Player,
  type Ruled,
} from "../data";
import type { ShownPick } from "../protocol";
import { filterIcon, filterLabel, filterSaid } from "../filters";
import { STATS, count, shortCount } from "../settings";
import styles from "../Offside.module.css";

type Shown = Ruled;

/** The question at a glance: "Most league goals", "Max 3 league titles" (or "Spanish players only"). */
export function QuestionChips({ q }: { q: Shown }) {
  return (
    <div className={styles.chips}>
      <span className={`${styles.chip} ${styles.chipMost}`}>{questionTitle(q)}</span>
      <span className={`${styles.chip} ${styles.chipLimit}`}>{ruleText(q)}</span>
    </div>
  );
}

/**
 * The round's rule, the loudest thing on the screen: referee yellow. With a limit, how much of it is used, filling up
 * as you pick (a small limit as boxes, one per title or club; a big one as a bar). With a filter, just the filter. It
 * stays yellow: an offside pick shows on its row, and in a Daily as a toast (`OffsideToast`). `used`: how much of the
 * limit the team's onside picks used. `team`: a Daily's team (with friends, picks stay hidden until the reveal).
 */
export function RuleBar({ q, used = 0, team = false }: { q: Shown; used?: number; team?: boolean }) {
  const f = filterOf(q);
  if (f) {
    return (
      <div className={styles.limit}>
        <span className={styles.limitTitle}>
          <span className={styles.ruleIcon}>{filterIcon(f)} </span>
          {filterLabel(f)}
        </span>
      </div>
    );
  }
  // With a limit, the team's onside picks never go over it (an offside pick's share doesn't count), so the meter stays full.
  const limit = q.limit!;
  const meter = team;
  const small = limit > 0 && limit <= 12;
  return (
    <div className={styles.limit}>
      <span className={styles.limitTitle}>Max {count(limit, q.limited!)}</span>
      {/* How much is used sits beside the rule, so a long limit ("Max 200 international caps") gets the whole line. */}
      <div className={styles.limitHead}>
        <span className={styles.limitRule}>{team ? "For your whole team" : ""}</span>
        {meter && (
          <span className={styles.limitUsed}>
            {used.toLocaleString("en-US")} / {limit.toLocaleString("en-US")}
          </span>
        )}
      </div>
      {meter &&
        (small ? (
          <div className={styles.pips} aria-hidden="true">
            {Array.from({ length: limit }, (_, i) => (
              <i key={i} className={i < used ? styles.pipOn : ""} />
            ))}
          </div>
        ) : (
          limit > 0 && (
            <div className={styles.meter} aria-hidden="true">
              <i style={{ width: `${(100 * Math.min(used, limit)) / limit}%` }} />
            </div>
          )
        ))}
    </div>
  );
}

/** The rule in a heading: "Max 3 league titles", or the filter with its icon ("🇪🇸 Spanish players only"). */
export function ruleTitle(q: Shown): string {
  const f = filterOf(q);
  return f ? `${filterIcon(f)} ${filterLabel(f)}` : ruleText(q);
}

/** With friends, whether one pick is offside: over the limit on its own, or not fitting the filter. */
export function pickIsOffside(pick: ShownPick, q: Shown): boolean {
  if (!filterOf(q)) return (pick.limited ?? 0) > q.limit!;
  const p = getPlayer(pick.id);
  return !p || !pickFits(p, q);
}

/** A pick's numbers in a line: "184 goals · 2 titles", or with a filter "85 goals · 🇪🇸". Someone who never did what
 * the filter asks says so: "251 wins · never played for Chelsea". */
export function pickSummary(pick: ShownPick, q: Shown): string {
  const p = getPlayer(pick.id);
  const f = filterOf(q);
  const rule = f ? (p ? filterSaid(f, ruleCell(p, q)) : "") : shortCount(pick.limited ?? 0, q.limited!);
  return `${shortCount(pick.most, q.most)}${rule ? ` · ${rule}` : ""}`;
}

/** The best answer in a line: "Lionel Messi · 327 league goals, 7 league titles" (no limit: no second part). */
export function bestLine(best: ShownPick, q: Shown): string {
  return `${best.name} · ${count(best.most, q.most)}${q.limited ? `, ${count(best.limited ?? 0, q.limited)}` : ""}`;
}

/** Headings over the picks: what each column is ("goals", then "titles" or "Nation"), so rows show values only. */
export function PickHead({ q }: { q: Shown }) {
  return (
    <li className={styles.pickHead}>
      <span />
      <span />
      <span>{STATS[q.most].short}</span>
      <span>{ruleHeading(q)}</span>
    </li>
  );
}

/**
 * A picked player: their number in the team, name, the stat that counts and the rule's column (their number of the
 * limited stat, or what they are). Offside (over the limit, or not fitting the filter): the column is red and the stat
 * struck through, since it counts for nothing.
 */
export function PickRow({
  n,
  q,
  player,
  offside = false,
  fresh = false,
}: {
  n: number;
  q: Shown;
  player: Player;
  offside?: boolean;
  fresh?: boolean;
}) {
  const filtered = !!filterOf(q);
  return (
    <li className={`${styles.pick} ${fresh ? styles.added : ""}`}>
      <span className={styles.pickN}>{n}</span>
      <span className={styles.pickName}>
        {player.name}
        {q.most === "bestSeason" && <small className={styles.pickSeason}>{bestSeasonName(player)}</small>}
      </span>
      <span className={`${styles.pickMost} ${offside ? styles.pickVoid : ""}`}>{statOf(player, q).toLocaleString("en-US")}</span>
      <span className={`${styles.pickLimited} ${filtered ? styles.pickTrait : ""} ${offside ? styles.pickLimitedOver : ""}`}>
        {ruleCell(player, q)}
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

/** How long the Offside toast shows. */
export const OFFSIDE_TOAST_MS = 2000;

/**
 * "🚩 Offside! Thierry Henry scores nothing", at the bottom of the screen for a moment (`OFFSIDE_TOAST_MS`) after an
 * offside pick.
 */
export function OffsideToast({ name }: { name: string }) {
  return (
    <div className={styles.toast} role="alert">
      🚩 Offside! {name} scores nothing
    </div>
  );
}
