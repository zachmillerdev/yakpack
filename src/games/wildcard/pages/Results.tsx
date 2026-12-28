import { useEffect, useState } from "react";
import { useLocation, useParams } from "react-router";
import type { GameResult, WildcardFriendsResult } from "../../../lib/apiTypes";
import { noGame } from "../../../lib/noGame";
import { useDocumentTitle } from "../../../lib/useDocumentTitle";
import { TIERS, tierOfPoints } from "../settings";
import { CODE_PATTERN } from "../protocol";
import { WildcardShell } from "../Wildcard";
import ui from "../../../lib/ui/ui.module.css";
import styles from "../Wildcard.module.css";
import r from "../components/Room.module.css";

const MEDALS = ["🥇", "🥈", "🥉"];

/**
 * /wildcard/results/:id: a game with friends in full: the final points, then each round with everyone's answer. Opened
 * from a room, the back link goes back to the room.
 */
export default function Results() {
  useDocumentTitle("Results · Wildcard", "/icons/wildcard.svg");
  const { id = "" } = useParams();
  const [game, setGame] = useState<WildcardFriendsResult | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    fetch(`/api/games/${id}`, { credentials: "same-origin" })
      .then((res) => (res.ok ? (res.json() as Promise<GameResult>) : Promise.reject(new Error(String(res.status)))))
      .then((g) => {
        if (cancelled) return;
        if (g.gameType === "wildcard" && g.mode === "friends") setGame(g);
        else throw new Error("404");
      })
      .catch((err: unknown) => !cancelled && setFailed(noGame(err)));
    return () => {
      cancelled = true;
    };
  }, [id]);

  // Opened from a room's end screen: back to that room (its final points and Play again), not the home page.
  const from = (useLocation().state as { room?: string } | null)?.room;
  const back =
    from && CODE_PATTERN.test(from) ? { to: `/wildcard?room=${from}`, label: `Room ${from}` } : { to: "/wildcard", label: "Wildcard" };
  if (!game)
    return (
      <WildcardShell back={back}>
        <section className={ui.panel}>
          <p className={ui.muted}>{failed ?? "Loading…"}</p>
        </section>
      </WildcardShell>
    );

  return (
    <WildcardShell back={back}>
      <section className={ui.panel}>
        <span className={styles.kicker}>Final points</span>
        <ol className={r.standings}>
          {game.players.map((p) => (
            <li key={p.name} className={`${r.resultRow} ${p.place === 1 ? r.top : ""}`}>
              <span aria-hidden="true">{MEDALS[p.place - 1] ?? `${p.place}.`}</span>
              <span className={r.whoName}>
                {p.name}
                {p.isYou && " (you)"}
              </span>
              <span className={r.total}>{p.score}</span>
            </li>
          ))}
        </ol>
      </section>
      {game.rounds.map((round, i) => (
        <section key={i} className={ui.panel}>
          <span className={styles.kicker}>Round {i + 1}</span>
          <h2 className={r.resultTitle}>{round.title}</h2>
          <ol className={r.standings}>
            {round.answers.map((a) => {
              const tier = tierOfPoints(a.points);
              return (
                <li key={a.name} className={r.resultRow}>
                  <span className={r.whoName}>{a.name}</span>
                  <span className={r.answer}>
                    {a.animalName && tier != null ? (
                      <>
                        <b className={styles[`t${tier}`]}>{a.animalName}</b>
                        <small>{TIERS[tier].name}</small>
                      </>
                    ) : (
                      <span className={r.none}>No answer</span>
                    )}
                  </span>
                  <span className={r.gained}>+{a.points}</span>
                </li>
              );
            })}
          </ol>
        </section>
      ))}
    </WildcardShell>
  );
}
