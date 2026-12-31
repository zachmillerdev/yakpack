import { useEffect, useState } from "react";
import type { Finished } from "../../../lib/daily/DailyPage";
import { fetchGame, fetchWoman, type FeaturedWoman } from "../lib/dailyApi";
import ui from "../../../lib/ui/ui.module.css";
import styles from "../HerName.module.css";

/** "Marie Curie" → "MC", for when she has no photo. */
const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter((w) => /^\p{Lu}/u.test(w))
    .map((w) => w[0])
    .slice(0, 2)
    .join("");

/**
 * "You named her! 4% of players did." Nothing if you didn't: you name one woman a round, so hardly anyone does.
 */
function youLine(namedHer: boolean, named: number, players: number): string | null {
  if (!namedHer) return null;
  return players < 2 ? "You named her!" : `You named her! ${Math.max(1, Math.round((100 * named) / players))}% of players did.`;
}

interface Props {
  woman: FeaturedWoman;
  namedHer: boolean;
  named: number;
  players: number;
}

/** The Woman of the day: her photo, what she's known for, and if you named her, how many others did. */
export function WomanCard({ woman, namedHer, named, players }: Props) {
  const you = youLine(namedHer, named, players);
  return (
    <section className={`${ui.panel} ${styles.wotd}`}>
      {/* Her name first, so it shows on a phone without scrolling; on desktop it sits beside the photo. */}
      <div className={styles.wotdHead}>
        <span className={styles.wotdKicker}>Woman of the day</span>
        <h2 className={styles.wotdName}>{woman.name}</h2>
        {woman.description && <p className={styles.wotdDesc}>{woman.description}</p>}
      </div>
      <div className={styles.wotdPhoto}>
        {woman.photo ? (
          <img src={woman.photo} alt="" />
        ) : (
          <span className={styles.wotdInitials} aria-hidden="true">
            {initials(woman.name)}
          </span>
        )}
      </div>
      <div className={styles.wotdText}>
        <p className={styles.wotdSummary}>{woman.summary}</p>
        {you && <p className={styles.wotdYou}>{you}</p>}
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

/** Under a Daily's results: the day's Woman of the day, if it has one. */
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
