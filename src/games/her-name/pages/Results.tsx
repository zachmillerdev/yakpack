import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import type { DailyResults, HerNameGameResult } from "../../../lib/apiTypes";
import { dailyDay, longDate, topPercent } from "../../../lib/daily/daily";
import { DailyScore, type Finished } from "../../../lib/daily/DailyPage";
import TopPill from "../../../lib/daily/TopPill";
import { useFromState } from "../../../lib/daily/useBackToDaily";
import { useDocumentTitle } from "../../../lib/useDocumentTitle";
import { levelOf } from "../categories";
import { HER_NAME_DAILY_INFO, LEVEL_NAMES, fetchGame, fetchResults, rollCallName } from "../lib/dailyApi";
import { loadWomen, type Woman, type Women } from "../women";
import { NamedList, TierBadge } from "../components/NamingBox";
import { HerNameShell } from "../HerName";
import ui from "../../ballpark/components/ui.module.css";
import styles from "../HerName.module.css";

/** Side by side with the results grid (DailyPages' 760px): a card wide enough for a longer, lower curve. */
const wide = () => typeof matchMedia === "function" && matchMedia("(min-width: 761px)").matches;

/**
 * Everyone's scores that day, for this roll call's Top %: from your own results for the day (so a shared link shows
 * them too once you've played it), else null.
 */
function useDayCounts(day: string | undefined) {
  const [results, setResults] = useState<DailyResults | null>(null);
  useEffect(() => {
    if (!day) return;
    let cancelled = false;
    fetchResults(day).then(
      (r) => !cancelled && setResults(r),
      () => {}, // Just the points, then.
    );
    return () => {
      cancelled = true;
    };
  }, [day]);
  return results?.status === "finished" ? results : null;
}

/**
 * /her-name/results/:id: one roll call in full: the score and Top %, then every woman named in each round, and the
 * best-known ones missed.
 */
export default function Results() {
  useDocumentTitle("Roll call · Her name", "/icons/her-name.svg");
  const { id = "" } = useParams();
  const [game, setGame] = useState<HerNameGameResult | null>(null);
  const [women, setWomen] = useState<Women | null>(null);
  const [failed, setFailed] = useState(false);
  // Which rounds you've closed: all open at first.
  const [closed, setClosed] = useState<Set<number>>(() => new Set());
  const day = useDayCounts(game?.day);

  useEffect(() => {
    let cancelled = false;
    Promise.all([fetchGame(id), loadWomen()]).then(
      ([g, w]) => {
        if (cancelled) return;
        setGame(g);
        setWomen(w);
      },
      () => !cancelled && setFailed(true),
    );
    return () => {
      cancelled = true;
    };
  }, [id]);

  // Back to the roll call, which still goes back where it was opened from (Yak Pack, or the past roll calls).
  const fromState = useFromState();
  const back = game
    ? { to: `/her-name/daily/${game.day}`, label: rollCallName(game.number), ...(fromState ? { state: fromState } : {}) }
    : { to: "/her-name", label: "Her name" };
  if (failed || (game && game.gameType !== "her-name"))
    return (
      <HerNameShell back={back}>
        <section className={ui.panel}>
          <p className={ui.muted}>Couldn't find that roll call.</p>
        </section>
      </HerNameShell>
    );
  if (!game || !women)
    return (
      <HerNameShell back={back}>
        <p className={styles.loading}>Loading…</p>
      </HerNameShell>
    );

  // This roll call's scores against everyone's that day.
  const score: Finished | null = day && {
    ...day,
    total: game.total,
    items: game.rounds.map((r, i) => ({
      id: r.category,
      title: r.title,
      score: r.points,
      counts: day.items[i]?.counts ?? [[r.points, 1]],
    })),
    gameId: game.id,
  };

  return (
    <HerNameShell back={back}>
      {score ? (
        <section className={ui.panel}>
          <DailyScore r={score} isToday={game.day === dailyDay()} info={HER_NAME_DAILY_INFO} curveWidth={wide() ? 760 : undefined} />
          {!game.isYou && <p className={ui.muted}>Someone's roll call. Can you beat it?</p>}
        </section>
      ) : (
        <section className={`${ui.panel} ${styles.center}`}>
          <span className={styles.kicker}>
            {rollCallName(game.number)} · {longDate(game.day)}
          </span>
          <p className={styles.bigScore}>{game.total} points</p>
          {!game.isYou && <p className={ui.muted}>Someone's roll call. Can you beat it?</p>}
        </section>
      )}
      <div className={styles.rounds}>
        {game.rounds.map((r, i) => {
          const named = r.named.map((wid) => women.byId.get(wid)).filter((w): w is Woman => !!w);
          const ids = new Set(r.named);
          const misses = (women.categories.get(r.category) ?? [])
            .filter((rank) => !ids.has(women.all[rank].id))
            .slice(0, 8)
            .map((rank) => women.all[rank]);
          const isOpen = !closed.has(i);
          const level = levelOf(r.category);
          const roundTop = score ? topPercent(score.items[i].counts, r.points) : null;
          return (
            <section key={i} className={ui.panel}>
              <button
                className={styles.roundBtn}
                type="button"
                aria-expanded={isOpen}
                onClick={() =>
                  setClosed((c) => {
                    const next = new Set(c);
                    if (!next.delete(i)) next.add(i);
                    return next;
                  })
                }
              >
                <span className={`${styles.kicker} level-${level}`}>
                  Round {i + 1} · {LEVEL_NAMES[level]}
                </span>
                <span className={styles.deepest}>
                  <b>{r.title}</b>
                  <span className={styles.roundEnd}>
                    <b>{r.points}</b>
                    <span className={`${styles.chevron} ${isOpen ? styles.chevronOpen : ""}`} aria-hidden="true">
                      <svg
                        viewBox="0 0 24 24"
                        width="18"
                        height="18"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M6 9l6 6 6-6" />
                      </svg>
                    </span>
                  </span>
                </span>
                <span className={`${styles.note} ${styles.roundNote}`}>
                  {named.length} named
                  {roundTop != null && <TopPill top={roundTop} />}
                </span>
              </button>
              {isOpen && (
                <>
                  {named.length > 0 ? (
                    <>
                      <p className={`${styles.listHead} ${styles.gap}`}>Named, in order</p>
                      <NamedList women={named} wide renderBadge={(w) => <TierBadge woman={w} />} />
                    </>
                  ) : (
                    <p className={`${styles.emptyRound} ${styles.gap}`}>No names this round.</p>
                  )}
                  {misses.length > 0 && (
                    <>
                      <p className={`${styles.listHead} ${styles.gap}`}>Best-known misses</p>
                      <div className={styles.chips}>
                        {misses.map((w) => (
                          <span key={w.id} className={`${styles.chip} ${styles.miss}`}>
                            {w.name}
                          </span>
                        ))}
                      </div>
                    </>
                  )}
                </>
              )}
            </section>
          );
        })}
      </div>
      <div className={styles.pageFoot}>
        <Link className={styles.textLink} to="/her-name/past-roll-calls">
          Past roll calls →
        </Link>
      </div>
    </HerNameShell>
  );
}
