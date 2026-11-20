import { useEffect, useState } from "react";
import { useLocation, useParams } from "react-router";
import type { OffsideFriendsResult, OffsideGameResult } from "../../../lib/apiTypes";
import { useDocumentTitle } from "../../../lib/useDocumentTitle";
import { STATS, count, type Stat } from "../settings";
import { questionTitle } from "../data";
import { CODE_PATTERN } from "../protocol";
import { OffsideShell } from "../Offside";
import ui from "../../ballpark/components/ui.module.css";
import styles from "../Offside.module.css";

const MEDALS = ["🥇", "🥈", "🥉"];

/**
 * /offside/results/:id: a game with friends in full: the standings, then each round with everyone's pick and points. Opened
 * from a room, the back link goes back to the room.
 */
export default function Results() {
  useDocumentTitle("Results · Offside", "/icons/offside.svg");
  const { id = "" } = useParams();
  const [game, setGame] = useState<OffsideFriendsResult | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let cancelled = false;
    fetch(`/api/games/${id}`, { credentials: "same-origin" })
      .then((res) =>
        res.ok ? (res.json() as Promise<OffsideFriendsResult | OffsideGameResult>) : Promise.reject(new Error(String(res.status))),
      )
      .then((g) => {
        if (cancelled) return;
        if (g.gameType === "offside" && g.mode === "friends") setGame(g);
        else setFailed(true);
      })
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, [id]);

  // Opened from a room's end screen: back to that room (its standings and Play again), not the home page.
  const from = (useLocation().state as { room?: string } | null)?.room;
  const back =
    from && CODE_PATTERN.test(from) ? { to: `/offside?room=${from}`, label: `Room ${from}` } : { to: "/offside", label: "Offside" };
  if (failed)
    return (
      <OffsideShell back={back}>
        <section className={ui.panel}>
          <p className={ui.muted}>Couldn't find that game.</p>
        </section>
      </OffsideShell>
    );
  if (!game)
    return (
      <OffsideShell back={back}>
        <section className={ui.panel}>
          <p className={ui.muted}>Loading…</p>
        </section>
      </OffsideShell>
    );

  return (
    <OffsideShell back={back}>
      <section className={ui.panel}>
        <span className={styles.kicker}>Final standings</span>
        <ol className={styles.standings}>
          {game.players.map((p) => (
            <li key={p.name} className={p.place === 1 ? styles.first : ""}>
              <span aria-hidden="true">{MEDALS[p.place - 1] ?? `${p.place}.`}</span>
              <span>
                {p.name}
                {p.isYou && " (you)"}
              </span>
              <span className={styles.pts}>{p.score}</span>
            </li>
          ))}
        </ol>
      </section>
      {game.questions.map(({ question: q, best, answers }, i) => (
        <section key={i} className={ui.panel}>
          <span className={styles.kicker}>Round {i + 1}</span>
          <h3 className={styles.cardTitle} style={{ fontSize: "1.25rem" }}>
            {STATS[q.most as Stat].emoji} {questionTitle(q)}, {count(q.limit, q.limited)} max
          </h3>
          <ul className={styles.answers}>
            {answers.map((a) => (
              <li key={a.name} className={`${styles.answer} ${a.pick && a.pick.limited > q.limit ? styles.answerOver : ""}`}>
                <span className={styles.answerWho}>{a.name}</span>
                <span className={styles.answerPts}>{a.points}</span>
                <span className={styles.answerPick}>{a.pick?.name ?? "No answer"}</span>
                {a.pick && (
                  <span className={styles.answerStats}>
                    {a.pick.most} {STATS[q.most].emoji} · {a.pick.limited} {STATS[q.limited].emoji}
                  </span>
                )}
              </li>
            ))}
          </ul>
          {best && (
            <p className={styles.fyiTeam}>
              Best answer: {best.name} · {count(best.most, q.most)}, {count(best.limited, q.limited)}
            </p>
          )}
        </section>
      ))}
    </OffsideShell>
  );
}
