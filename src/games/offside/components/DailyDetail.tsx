import { useEffect, useState } from "react";
import type { OffsideGameResult } from "../../../lib/apiTypes";
import type { Finished } from "../../../lib/daily/DailyPage";
import { counted, getDailyQuestion, pickFits, ruleCell, ruleHeading, statOf, type Rule } from "../data";
import { getFilter } from "../filters";
import { STATS, TEAM_SIZE, count, penalty, pickBand, type Stat } from "../settings";
import { fetchGame } from "../lib/api";
import { QuestionChips } from "./Parts";
import ui from "../../ballpark/components/ui.module.css";
import styles from "../Offside.module.css";

/** "goals-titles-3" or "goals-only-spanish" → the question's parts (for a question since retired, too). */
export function parseQuestionId(id: string): ({ most: Stat } & Rule) | null {
  const known = getDailyQuestion(id);
  if (known) return known;
  const [most, limited, ...rest] = id.split("-");
  if (!(most in STATS)) return null;
  if (limited === "only") return getFilter(rest.join("-")) ? { most: most as Stat, filter: rest.join("-") } : null;
  return limited in STATS && /^\d+$/.test(rest[0] ?? "") ? { most: most as Stat, limited: limited as Stat, limit: Number(rest[0]) } : null;
}

/** Under the day's name on the results' score card: the question, as chips. */
export function DailyQuestion({ r }: { r: Finished }) {
  const q = r.items[0] ? parseQuestionId(r.items[0].id) : null;
  return q ? <QuestionChips q={q} /> : null;
}

/**
 * The results' detail: your team, a square per pick for how good it was (against the best team's average pick), the
 * total and any offside penalty (with a filter, the picks that don't fit). Then, underneath, the best possible team.
 */
export default function DailyDetail({ r }: { r: Finished }) {
  const [game, setGame] = useState<OffsideGameResult | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (r.gameId) fetchGame(r.gameId).then(setGame, () => setFailed(true));
  }, [r.gameId]);

  if (!r.gameId || failed) {
    return (
      <section className={ui.panel}>
        <p className={ui.muted}>Couldn't load your team.</p>
      </section>
    );
  }
  if (!game) {
    return (
      <section className={ui.panel}>
        <p className={ui.muted}>Loading…</p>
      </section>
    );
  }
  const { question: q } = game;
  const average = game.bestScore / TEAM_SIZE;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <section className={ui.panel}>
        <span className={styles.kicker}>Your team</span>
        <ul className={styles.team}>
          <li className={`${styles.teamRow} ${styles.teamHead}`}>
            <span />
            <span>{STATS[q.most].short}</span>
            <span>{ruleHeading(q)}</span>
          </li>
          {game.picks.map((p) => {
            const misfit = !pickFits(p, q);
            return (
              <li key={p.id} className={styles.teamRow}>
                <span className={styles.teamName}>
                  <i className={`${styles.square} ${styles[pickBand(counted(p, q), average)]}`} aria-hidden="true" />
                  {p.name}
                </span>
                <span className={`${styles.teamStats} ${misfit ? styles.pickVoid : ""}`}>{statOf(p, q).toLocaleString("en-US")}</span>
                <span className={`${styles.teamStats} ${misfit ? styles.teamOver : ""}`}>{ruleCell(p, q)}</span>
              </li>
            );
          })}
        </ul>
        <div className={`${styles.teamRow} ${styles.teamTotal}`}>
          <span className={styles.teamName}>Total</span>
          <span>{game.total.toLocaleString("en-US")}</span>
          {/* With a limit, how much of it the team used (red if over). */}
          <span className={game.offside && q.limited ? styles.teamOver : ""}>{q.limited ? game.used.toLocaleString("en-US") : ""}</span>
        </div>
        {/* Offside: what it cost (a share for going over, or the picks that don't fit), then the score that counts. */}
        {game.offside && (
          <>
            <div className={`${styles.teamRow} ${styles.teamPenalty}`}>
              <span className={styles.teamName}>
                <span className={styles.offsideTag}>🚩 Offside</span>
                {q.limited ? ` −${Math.round(penalty(game.used, q.limit) * 100)}%` : ""}
              </span>
              <span>−{(game.total - game.score).toLocaleString("en-US")}</span>
              <span />
            </div>
            <div className={`${styles.teamRow} ${styles.teamTotal}`}>
              <span className={styles.teamName}>Score</span>
              <span>{game.score.toLocaleString("en-US")}</span>
              <span />
            </div>
          </>
        )}
      </section>
      <div className={styles.fyi}>
        <span className={styles.kicker}>Best possible team</span>
        <p className={styles.fyiTeam}>
          {game.best.map((p) => p.name).join(", ")} · {count(game.bestScore, q.most)}
          {q.limited
            ? `, ${count(
                game.best.reduce((n, p) => n + p[q.limited], 0),
                q.limited,
              )}`
            : ""}
        </p>
      </div>
    </div>
  );
}
