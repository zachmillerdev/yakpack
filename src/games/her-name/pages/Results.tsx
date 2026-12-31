import { useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router";
import type { DailyResults, GameResult, HerNameFriendsResult } from "../../../lib/apiTypes";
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
import { CODE_PATTERN } from "../protocol";
import { tierOfPoints } from "../settings";
import { HerNameShell } from "../HerName";
import ui from "../../../lib/ui/ui.module.css";
import styles from "../HerName.module.css";
import r from "../components/Room.module.css";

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
 * /her-name/results/:id: one roll call, or one game with friends, in full. For a roll call: who was named in each round, her points and the round's Top %. Roll calls from before January 2027 had 3 rounds and as many names as you could think of: the least
 * known is the round's answer, and the others are listed under her.
 */
export default function Results() {
  useDocumentTitle("Roll call · Her name", "/icons/her-name.svg");
  const { id = "" } = useParams();
  const [game, setGame] = useState<GameResult | null>(null);
  const [women, setWomen] = useState<Women | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const friends = game?.gameType === "her-name" && "mode" in game ? game : null;
  const rollCall = game?.gameType === "her-name" && !("mode" in game) ? game : null;
  const day = useDayCounts(rollCall?.day);

  useEffect(() => {
    let cancelled = false;
    Promise.all([fetchGame<GameResult>(id), loadWomen()]).then(
      ([g, w]) => {
        if (cancelled) return;
        setGame(g);
        setWomen(w);
      },
      (err: unknown) => !cancelled && setFailed(noGame(err, "game")),
    );
    return () => {
      cancelled = true;
    };
  }, [id]);

  // Back to the room it was opened from, or to the roll call, which still goes back where that was opened from (Yak Pack, or
  // the past roll calls).
  const fromState = useFromState();
  const room = (useLocation().state as { room?: string } | null)?.room;
  const back =
    room && CODE_PATTERN.test(room)
      ? { to: `/her-name?room=${room}`, label: `Room ${room}` }
      : rollCall
        ? { to: `/her-name/daily/${rollCall.day}`, label: rollCallName(rollCall.number), ...(fromState ? { state: fromState } : {}) }
        : { to: "/her-name", label: "Her name" };
  if (failed || (game && !friends && !rollCall))
    return (
      <HerNameShell back={back}>
        <section className={ui.panel}>
          <p className={ui.muted}>{failed ?? "Couldn't find that game."}</p>
        </section>
      </HerNameShell>
    );
  if (friends && women)
    return (
      <HerNameShell back={back}>
        <Friends game={friends} women={women} />
      </HerNameShell>
    );
  if (!rollCall || !women)
    return (
      <HerNameShell back={back}>
        <p className={styles.loading}>Loading…</p>
      </HerNameShell>
    );

  return (
    <HerNameShell back={back}>
      <section className={`${ui.panel} ${styles.center}`}>
        <span className={styles.kicker}>
          {rollCallName(rollCall.number)} · {longDate(rollCall.day)}
        </span>
        <p className={styles.bigScore}>{rollCall.total} points</p>
        {!rollCall.isYou && <p className={ui.muted}>Someone's roll call. Can you beat it?</p>}
      </section>
      <div className={styles.rounds}>
        {rollCall.rounds.map((round, i) => {
          const named = round.named.map((wid) => women.byId.get(wid)).filter((w): w is Woman => !!w);
          const answer = answerOf(named);
          const others = named.filter((w) => w !== answer);
          const roundCounts = day?.items[i]?.counts;
          const roundTop = roundCounts ? topPercent(roundCounts, round.points) : null;
          return (
            <section key={i} className={ui.panel}>
              <span className={styles.kicker}>Round {i + 1}</span>
              <div className={styles.deepest}>
                <b>{round.title}</b>
                {roundTop != null && <TopPill top={roundTop} />}
              </div>
              {answer ? (
                <div className={`${styles.answer} ${styles.gap}`}>
                  <div>
                    <b>{answer.name}</b>
                    {lifespan(answer) && <p className={styles.note}>{lifespan(answer)}</p>}
                  </div>
                  {/* By the points saved then: her tier can change when the list is rebuilt. */}
                  <TierBadge tier={tierOfPoints(round.points) ?? women.tierIn(undefined, answer)} />
                </div>
              ) : (
                <p className={`${styles.emptyRound} ${styles.gap}`}>No answer</p>
              )}
              {others.length > 0 && <Names title="Also named" women={others} />}
              {/* Not on a shared link to a day you haven't played: it'd give you the answers. */}
              {(rollCall.isYou || day) && <AllAnswers women={women} category={round.category} title={round.title} answer={answer} />}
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

/** A game with friends: the final points, then each round with everyone's answer, best first. */
function Friends({ game, women }: { game: HerNameFriendsResult; women: Women }) {
  return (
    <>
      <section className={ui.panel}>
        <span className={styles.kicker}>Final points</span>
        <ol className={`${r.final} ${r.saved}`}>
          {game.players.map((p) => (
            <li key={p.name} className={p.isYou ? r.you : ""}>
              <span>{p.place}</span>
              <span className={r.finalName}>{p.name}</span>
              <b className={r.total}>{p.score}</b>
            </li>
          ))}
        </ol>
      </section>
      {game.rounds.map((round, i) => {
        const yours = round.answers.find((a) => a.isYou)?.woman;
        return (
          <section key={i} className={ui.panel}>
            <span className={styles.kicker}>Round {i + 1}</span>
            <div className={styles.deepest}>
              <b>{round.title}</b>
            </div>
            <ol className={`${r.final} ${r.savedRound}`}>
              {round.answers.map((a) => {
                const tier = tierOfPoints(a.points);
                return (
                  <li key={a.name} className={a.isYou ? r.you : ""}>
                    <span className={r.finalName}>{a.name}</span>
                    <span className={a.womanName ? "" : ui.muted}>{a.womanName ?? "No answer"}</span>
                    {tier !== null && <TierBadge tier={tier} plain />}
                  </li>
                );
              })}
            </ol>
            <AllAnswers women={women} category={round.category} title={round.title} answer={(yours && women.byId.get(yours)) || null} />
          </section>
        );
      })}
    </>
  );
}
