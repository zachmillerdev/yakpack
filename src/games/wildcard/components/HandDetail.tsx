import { useEffect, useState } from "react";
import type { DailyResults, WildcardGameResult } from "../../../lib/apiTypes";
import { TIERS, type TierIndex } from "../settings";
import { fetchGame, tierFromPoints } from "../lib/dailyApi";
import PlayingCard from "./PlayingCard";
import ui from "../../ballpark/components/ui.module.css";
import styles from "../Wildcard.module.css";

type Finished = Extract<DailyResults, { status: "finished" }>;

/** On the results page, in place of the usual list: your hand fanned out, then each round's category and animal. */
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
    return { title: item.title, name: saved?.name ?? null, tier, points: item.score };
  });

  return (
    <section className={ui.panel}>
      <span className={styles.kicker}>Your hand</span>
      <div className={styles.hand}>
        {rounds.map((x, i) =>
          x.tier != null ? (
            <PlayingCard key={i} tier={x.tier} name={x.name ?? "…"} foot={x.title} />
          ) : (
            <PlayingCard key={i} state="empty" foot={x.title} />
          ),
        )}
      </div>
      <ul className={styles.rounds}>
        {rounds.map((x, i) => (
          <li key={i}>
            <span>
              <b>{x.title}</b>
              <small>{x.tier != null ? `${x.name ?? "…"} · ${TIERS[x.tier].name}` : "No answer"}</small>
            </span>
            <span className={`${styles.roundPts} ${x.tier != null ? styles[`t${x.tier}`] : ""}`}>
              <span className={styles.pts}>+{x.points}</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
