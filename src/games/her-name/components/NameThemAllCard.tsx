import { useEffect, useState } from "react";
import { Link } from "react-router";
import { shortCount, type ScoreCounts } from "../../../lib/daily/daily";
import { fetchNamed } from "../lib/list";
import { standing, type Standing } from "../lib/standing";
import Garden, { GardenFoot } from "./Garden";
import ui from "../../../lib/ui/ui.module.css";
import styles from "../HerName.module.css";

/**
 * The home screen's Name them all card: what it is until you've named someone, then how your list compares with
 * everyone's, as a garden with a flower for each player.
 */
export default function NameThemAllCard() {
  const [lists, setLists] = useState<{ count: number; others: ScoreCounts } | "failed" | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchNamed().then(
      ({ named, others }) => !cancelled && setLists({ count: named.size, others }),
      () => !cancelled && setLists("failed"),
    );
    return () => {
      cancelled = true;
    };
  }, []);

  // Room for the garden, so the page doesn't jump when it's in.
  if (!lists)
    return (
      <section className={`${ui.panel} ${styles.gardenCard}`} aria-busy="true">
        <h2 className={styles.kicker}>Name them all</h2>
      </section>
    );

  const { count, others } = lists === "failed" ? { count: 0, others: [] } : lists;
  const mine = standing(count, others);
  return (
    <section className={`${ui.panel} ${styles.gardenCard}`}>
      {mine ? (
        <>
          <h2 className={styles.kicker}>Name them all</h2>
          <Headline mine={mine} />
        </>
      ) : (
        <>
          <h2 className={styles.cardTitle}>Name them all</h2>
          <p className={styles.gardenSay}>List every famous woman you can think of. No timer, and you can add more any time.</p>
        </>
      )}
      {lists !== "failed" && <Garden count={count} others={others} />}
      {mine ? (
        <GardenFoot
          left={
            mine.top != null && mine.top <= 50
              ? [`#${mine.rank.toLocaleString()}`, `of ${shortCount(mine.players)}`]
              : [count.toLocaleString(), "named"]
          }
          gap={mine.gap}
        />
      ) : (
        lists !== "failed" && <p className={styles.note}>The more you name, the taller your flower.</p>
      )}
      <div className={styles.actions}>
        <Link className={`${ui.btn} ${mine ? "" : ui.primary}`} to="/her-name/all">
          {mine ? "Keep going" : lists === "failed" ? "Open your list" : "Start your list"}
        </Link>
      </div>
    </section>
  );
}

/** The share of players you've passed; your place, in the bottom half or with too few players to say. */
function Headline({ mine: { rank, players, top, gap } }: { mine: Standing }) {
  if (top == null || top > 50)
    return (
      <>
        <p className={styles.gardenBig}>#{rank.toLocaleString()}</p>
        <p className={styles.gardenSay}>
          of {shortCount(players)} {players === 1 ? "player" : "players"}
        </p>
      </>
    );
  const first = rank === 1 && gap?.label === "ahead of #2";
  return (
    <>
      <p className={styles.gardenSay}>You've named more women than</p>
      <p className={styles.gardenBig}>{first ? "everyone" : `${100 - top}%`}</p>
      {!first && <p className={styles.gardenSay}>of players</p>}
    </>
  );
}
