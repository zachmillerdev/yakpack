import { useEffect, useState } from "react";
import type { DailyResults, WildcardGameResult } from "../../../lib/apiTypes";
import type { TierIndex } from "../settings";
import { fetchGame, tierFromPoints } from "../lib/dailyApi";
import PlayingCard from "./PlayingCard";
import ui from "../../../lib/ui/ui.module.css";
import styles from "../Wildcard.module.css";

type Finished = Extract<DailyResults, { status: "finished" }>;

/** On the results page, in place of the usual list: each round's card (small: its points, finish and suit), then the category with your animal under it. */
export default function HandDetail({ r }: { r: Finished }) {
  const [game, setGame] = useState<WildcardGameResult | null>(null);
  useEffect(() => {
    if (!r.gameId) return;
    let cancelled = false;
    fetchGame(r.gameId).then(
      (g) => !cancelled && setGame(g),
      () => {},
    );
    return () => {
      cancelled = true;
    };
  }, [r.gameId]);

  const rounds = r.items.map((item, i) => {
    const saved = game?.rounds.find((x) => x.category === item.id) ?? game?.rounds[i];
    const tier = tierFromPoints(item.score) as TierIndex | null;
    return { title: item.title, name: saved?.name ?? null, suit: saved?.suit ?? null, tier, points: item.score };
  });

  return (
    <section className={ui.panel}>
      <span className={styles.kicker}>Your hand</span>
      <ul className={styles.rounds}>
        {rounds.map((x, i) => (
          <li key={i}>
            {x.tier != null ? (
              <div aria-hidden="true">
                <PlayingCard className={styles.roundCard} tier={x.tier} name="" foot="" suit={x.suit} />
              </div>
            ) : (
              <i className={styles.blank} aria-hidden="true">
                {x.points}
              </i>
            )}
            <div>
              <span>{x.title}</span>
              <b className={x.tier == null ? styles.none : ""}>
                {x.tier != null ? (x.name ?? "…") : "No answer"}
                <span className={ui.srOnly}>{`: ${x.points} points`}</span>
              </b>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
