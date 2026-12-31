import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import type { DailyResults, HerNameGameResult } from "../../../lib/apiTypes";
import { longDate, topPercent } from "../../../lib/daily/daily";
import TopPill from "../../../lib/daily/TopPill";
import { useFromState } from "../../../lib/daily/useBackToDaily";
import { noGame } from "../../../lib/noGame";
import { useDocumentTitle } from "../../../lib/useDocumentTitle";
import { fetchGame, fetchResults, rollCallName } from "../lib/dailyApi";
import { loadWomen, type Woman, type Women } from "../women";
import AllAnswers from "../components/AllAnswers";
import { TierBadge, lifespan } from "../components/NamingBox";
import { answerOf } from "../lib/answer";
import { tierOfPoints } from "../settings";
import { HerNameShell } from "../HerName";
import ui from "../../../lib/ui/ui.module.css";
import styles from "../HerName.module.css";

/**
 * Everyone's scores in each round that day, for this roll call's Top % in each: from your own results for the day (so a shared link shows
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
 * /her-name/results/:id: one roll call in full: who was named in each round, her points and the round's Top %. Roll calls from before January 2027 had 3 rounds and as many names as you could think of: the least
 * known is the round's answer, and the others are listed under her.
 */
export default function Results() {
  useDocumentTitle("Roll call · Her name", "/icons/her-name.svg");
  const { id = "" } = useParams();
  const [game, setGame] = useState<HerNameGameResult | null>(null);
  const [women, setWomen] = useState<Women | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const day = useDayCounts(game?.day);

  useEffect(() => {
    let cancelled = false;
    Promise.all([fetchGame(id), loadWomen()]).then(
      ([g, w]) => {
        if (cancelled) return;
        setGame(g);
        setWomen(w);
      },
      (err: unknown) => !cancelled && setFailed(noGame(err, "roll call")),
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
          <p className={ui.muted}>{failed ?? "Couldn't find that roll call."}</p>
        </section>
      </HerNameShell>
    );
  if (!game || !women)
    return (
      <HerNameShell back={back}>
        <p className={styles.loading}>Loading…</p>
      </HerNameShell>
    );

  return (
    <HerNameShell back={back}>
      <section className={`${ui.panel} ${styles.center}`}>
        <span className={styles.kicker}>
          {rollCallName(game.number)} · {longDate(game.day)}
        </span>
        <p className={styles.bigScore}>{game.total} points</p>
        {!game.isYou && <p className={ui.muted}>Someone's roll call. Can you beat it?</p>}
      </section>
      <div className={styles.rounds}>
        {game.rounds.map((r, i) => {
          const named = r.named.map((wid) => women.byId.get(wid)).filter((w): w is Woman => !!w);
          const answer = answerOf(named);
          const others = named.filter((w) => w !== answer);
          const roundCounts = day?.items[i]?.counts;
          const roundTop = roundCounts ? topPercent(roundCounts, r.points) : null;
          return (
            <section key={i} className={ui.panel}>
              <span className={styles.kicker}>Round {i + 1}</span>
              <div className={styles.deepest}>
                <b>{r.title}</b>
                {roundTop != null && <TopPill top={roundTop} />}
              </div>
              {answer ? (
                <div className={`${styles.answer} ${styles.gap}`}>
                  <div>
                    <b>{answer.name}</b>
                    {lifespan(answer) && <p className={styles.note}>{lifespan(answer)}</p>}
                  </div>
                  {/* By the points saved then: her tier can change when the list is rebuilt. */}
                  <TierBadge tier={tierOfPoints(r.points) ?? women.tierIn(undefined, answer)} />
                </div>
              ) : (
                <p className={`${styles.emptyRound} ${styles.gap}`}>No answer</p>
              )}
              {others.length > 0 && <Names title="Also named" women={others} />}
              {/* Not on a shared link to a day you haven't played: it'd give you the answers. */}
              {(game.isYou || day) && <AllAnswers women={women} category={r.category} title={r.title} answer={answer} />}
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

/** A titled row of names. */
function Names({ title, women }: { title: string; women: Woman[] }) {
  return (
    <>
      <p className={`${styles.listHead} ${styles.gap}`}>{title}</p>
      <div className={styles.chips}>
        {women.map((w) => (
          <span key={w.id} className={styles.chip}>
            {w.name}
          </span>
        ))}
      </div>
    </>
  );
}
