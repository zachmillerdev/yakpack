// Small pieces shared by Offside's screens: the question as chips, the rule bar, and a picked player's row.
import { bestSeasonName, filterOf, getPlayer, ruleCell, ruleHeading, ruleText, pickFits, statOf, type Player, type Ruled } from "../data";
import { useEffect, useRef, useState } from "react";
import type { ShownPick } from "../protocol";
import { filterIcon, filterLabel } from "../filters";
import { STATS, count, penalty, shortCount } from "../settings";
import styles from "../Offside.module.css";

type Shown = Ruled;

/** The question at a glance: "Most Premier League goals", "Max 3 Premier League titles" (or "Spanish players only"). */
export function QuestionChips({ q }: { q: Shown }) {
  return (
    <div className={styles.chips}>
      <span className={`${styles.chip} ${styles.chipMost}`}>Most {STATS[q.most].most}</span>
      <span className={`${styles.chip} ${styles.chipLimit}`}>{ruleText(q)}</span>
    </div>
  );
}

/**
 * The round's rule, the loudest thing on the screen: referee yellow. With a limit, how much of it is used, filling up
 * as you pick (a small limit as boxes, one per title or club; a big one as a bar). With a filter, just the filter.
 * Offside, flag red: "🚩 Offside!" and what it costs. `used`: how much of the limit the team's used, or (with a
 * filter) how many picks don't fit. `team`: a Daily's team (with friends, picks stay hidden until the reveal).
 */
export function RuleBar({ q, used = 0, team = false }: { q: Shown; used?: number; team?: boolean }) {
  const f = filterOf(q);
  const flash = useFlash(f ? used : 0);
  if (f) {
    const over = used > 0;
    return (
      <div className={`${styles.limit} ${over ? styles.over : ""}`} role="status">
        <span className={styles.limitTitle}>
          {flash ? (
            "🚩 Offside!"
          ) : (
            <>
              <span className={styles.ruleIcon}>{filterIcon(f)} </span>
              {filterLabel(f)}
            </>
          )}
        </span>
      </div>
    );
  }
  const limit = q.limit!;
  const meter = team;
  const over = used > limit;
  const cost = Math.round(penalty(used, limit) * 100);
  const small = limit > 0 && limit <= 12 && Math.max(used, limit) <= 16;
  return (
    <div className={`${styles.limit} ${over ? styles.over : ""}`} role="status">
      <span className={styles.limitTitle}>{over ? "🚩 Offside!" : `Max ${count(limit, q.limited!)}`}</span>
      {/* How much is used sits beside the rule, so a long limit ("Max 200 international caps") gets the whole line. */}
      <div className={styles.limitHead}>
        <span className={styles.limitRule}>{!over && team ? "For your whole team" : ""}</span>
        {meter && (
          <span className={styles.limitUsed}>
            {used.toLocaleString("en-US")} / {limit.toLocaleString("en-US")}
            {over ? ` · −${cost}%` : ""}
          </span>
        )}
      </div>
      {meter &&
        (small ? (
          <div className={styles.pips} aria-hidden="true">
            {Array.from({ length: Math.max(used, limit) }, (_, i) => (
              <i key={i} className={i < Math.min(used, limit) ? styles.pipOn : i >= limit ? styles.pipOver : ""} />
            ))}
          </div>
        ) : (
          limit > 0 && (
            <div className={styles.meter} aria-hidden="true">
              <i style={{ width: `${(100 * Math.min(used, limit)) / Math.max(used, limit)}%` }} />
              {over && <i className={styles.pipOver} style={{ width: `${(100 * (used - limit)) / used}%` }} />}
            </div>
          )
        ))}
    </div>
  );
}

/** How long "Offside!" shows when a pick doesn't fit the filter, before the rule comes back (in red). */
export const OFFSIDE_FLASH_MS = 2000;

/** True for a moment each time `misfits` goes up (not on first showing, after a reload). */
function useFlash(misfits: number): boolean {
  const [flash, setFlash] = useState(false);
  const last = useRef(misfits);
  useEffect(() => {
    const more = misfits > last.current;
    last.current = misfits;
    if (!more) return;
    setFlash(true);
    const t = setTimeout(() => setFlash(false), OFFSIDE_FLASH_MS);
    return () => clearTimeout(t);
  }, [misfits]);
  return flash;
}

/** The rule in a heading: "Max 3 Premier League titles", or the filter with its icon ("🇪🇸 Spanish players only"). */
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

/** A pick's numbers in a line: "184 PL goals · 2 PL titles", or with a filter "85 PL goals · 🇪🇸". */
export function pickSummary(pick: ShownPick, q: Shown): string {
  const p = getPlayer(pick.id);
  const rule = filterOf(q) ? (p ? ruleCell(p, q) : "") : shortCount(pick.limited ?? 0, q.limited!);
  return `${shortCount(pick.most, q.most)}${rule ? ` · ${rule}` : ""}`;
}

/** The best answer in a line: "Alan Shearer · 260 Premier League goals, 1 Premier League title" (no limit: no second part). */
export function bestLine(best: ShownPick, q: Shown): string {
  return `${best.name} · ${count(best.most, q.most)}${q.limited ? `, ${count(best.limited ?? 0, q.limited)}` : ""}`;
}

/** Headings over the picks: what each column is ("PL goals", then "PL titles" or "Nation"), so rows show values only. */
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
 * limited stat, or what they are). Red when offside: the number that took you over, or a trait that doesn't fit (whose
 * stat is then struck through: it counts for nothing).
 */
export function PickRow({
  n,
  q,
  player,
  over = false,
  fresh = false,
}: {
  n: number;
  q: Shown;
  player: Player;
  over?: boolean;
  fresh?: boolean;
}) {
  const filtered = !!filterOf(q);
  const misfit = filtered && !pickFits(player, q);
  return (
    <li className={`${styles.pick} ${fresh ? styles.added : ""}`}>
      <span className={styles.pickN}>{n}</span>
      <span className={styles.pickName}>
        {player.name}
        {q.most === "bestSeason" && <small className={styles.pickSeason}>{bestSeasonName(player)}</small>}
      </span>
      <span className={`${styles.pickMost} ${misfit ? styles.pickVoid : ""}`}>{statOf(player, q).toLocaleString("en-US")}</span>
      <span className={`${styles.pickLimited} ${filtered ? styles.pickTrait : ""} ${over || misfit ? styles.pickLimitedOver : ""}`}>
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

export const ordinal = (n: number) => `${n}${n === 1 ? "st" : n === 2 ? "nd" : n === 3 ? "rd" : "th"}`;
