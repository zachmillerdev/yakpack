import { useEffect, useState } from "react";
import type { Finished } from "../../../lib/daily/DailyPage";
import { fetchGame, fetchWoman, type FeaturedWoman } from "../lib/dailyApi";
import ui from "../../ballpark/components/ui.module.css";
import styles from "../HerName.module.css";

/** "Marie Curie" → "MC", for when she has no photo. */
const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter((w) => /^\p{Lu}/u.test(w))
    .map((w) => w[0])
    .slice(0, 2)
    .join("");

/** "You missed her · 38% of players named her" (just the first part while you're the only player). */
function youLine(namedHer: boolean, named: number, players: number): string {
  const you = namedHer ? "You named her" : "You missed her";
  if (players < 2) return you;
  return `${you} · ${Math.round((100 * named) / players)}% of players named her`;
}

interface Props {
  woman: FeaturedWoman;
  namedHer: boolean;
  named: number;
  players: number;
  /** The full screen after the last round (her photo as the cover), or the smaller card on the results page. */
  big?: boolean;
}

/** The Woman of the day: her photo, what she's known for, and whether you (and everyone else) named her. */
export function WomanCard({ woman, namedHer, named, players, big }: Props) {
  const cover = (
    <div className={`${styles.wotdCover} ${big ? styles.wotdBig : ""}`}>
      {woman.photo ? (
        <img src={woman.photo} alt="" />
      ) : (
        <span className={styles.wotdInitials} aria-hidden="true">
          {initials(woman.name)}
        </span>
      )}
      <div className={styles.wotdShade} />
      <div className={styles.wotdTitle}>
        <span className={styles.wotdKicker}>Woman of the day</span>
        <h2 className={styles.wotdName}>{woman.name}</h2>
        {woman.description && <p className={styles.wotdDesc}>{woman.description}</p>}
      </div>
    </div>
  );
  return (
    <section className={`${ui.panel} ${styles.wotd}`}>
      {cover}
      <div className={styles.wotdBody}>
        <p className={styles.wotdSummary}>{woman.summary}</p>
        <p className={styles.wotdYou}>{youLine(namedHer, named, players)}</p>
        <div className={styles.wotdFoot}>
          {woman.photo && woman.credit ? (
            <a href={woman.photoPage ?? woman.url} target="_blank" rel="noreferrer">
              Photo: {woman.credit}
            </a>
          ) : (
            <span />
          )}
          <a className={styles.wotdMore} href={woman.url} target="_blank" rel="noreferrer">
            Wikipedia ›
          </a>
        </div>
      </div>
    </section>
  );
}

/** Under Round by round on a Daily's results: the day's Woman of the day, if it has one. */
export function WomanOfTheDayCard({ r }: { r: Finished }) {
  const [data, setData] = useState<(Awaited<ReturnType<typeof fetchWoman>> & { namedHer: boolean }) | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([fetchWoman(r.day), r.gameId ? fetchGame(r.gameId).catch(() => null) : null]).then(
      ([w, game]) => {
        if (cancelled || !w.woman) return;
        const namedHer = !!game?.rounds.some((round) => round.named.includes(w.woman!.id));
        setData({ ...w, namedHer });
      },
      () => {}, // No card, rather than an error about a bonus.
    );
    return () => {
      cancelled = true;
    };
  }, [r.day, r.gameId]);

  return data?.woman ? <WomanCard woman={data.woman} namedHer={data.namedHer} named={data.named} players={data.players} /> : null;
}
