import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router";
import type { DibsGameResult } from "../../../lib/apiTypes";
import type { Finished } from "../../../lib/daily/DailyPage";
import { FROM_HOME, useFromHome } from "../../../lib/daily/useBackToDaily";
import { HIDDEN_POINTS } from "../settings";
import { getTheme } from "../themes";
import { fetchGame } from "../lib/api";
import Words from "./Words";
import ui from "../../ballpark/components/ui.module.css";
import styles from "../Dibs.module.css";

/** The day's theme, on the score card. The grid's id says it ("5-nature-185"), so it shows straight away. */
export function DailyTheme({ r }: { r: Finished }) {
  const id = r.items[0]?.id;
  const theme = id ? getTheme(id.split("-")[1]) : undefined;
  if (!theme) return null;
  return (
    <span className={`${styles.themeBadge} ${styles.resultsTheme}`}>
      <span aria-hidden="true">{theme.emoji}</span> {theme.title}
    </span>
  );
}

/** A finished Daily's results, beside the score: your words (how many, and your best), and the best words you missed. */
export default function DailyDetail({ r }: { r: Finished }) {
  const [game, setGame] = useState<DibsGameResult | null>(null);
  const [failed, setFailed] = useState(false);
  const here = useLocation().pathname;
  const fromHome = useFromHome();
  useEffect(() => {
    if (r.gameId) fetchGame(r.gameId).then(setGame, () => setFailed(true));
  }, [r.gameId]);

  if (!game) {
    return (
      <section className={ui.panel}>
        <p className={failed ? ui.error : ui.muted}>{failed ? "Couldn't load your words." : "Loading…"}</p>
      </section>
    );
  }
  const theme = getTheme(game.theme);
  const themed = game.words.filter((w) => w.theme).length;
  // "animal words", not "animals words" (Animals, Sports and Colors are plural).
  const themeName = theme?.title.toLowerCase().replace(/s$/, "") ?? "theme";
  // Your best: the most points (the longer word on a tie). Missed: the grid's best word first, if you didn't find it.
  const best = [...game.words].sort((a, b) => b.points - a.points || b.word.length - a.word.length)[0];
  const missed = game.hiddenBy ? game.missed : [{ word: game.hidden, points: HIDDEN_POINTS, hidden: true }, ...game.missed];
  return (
    <div className={styles.column}>
      <section className={ui.panel}>
        <span className={styles.kicker}>Your words</span>
        <p className={styles.stats}>
          {game.words.length === 0
            ? "You didn't find any words."
            : `${count(game.words.length, "word")} · ${count(themed, `${themeName} word`)}`}
        </p>
        {best && (
          <div className={styles.bestRow}>
            <span className={styles.bestLabel}>Your best</span>
            <Words words={[best]} />
          </div>
        )}
        {r.gameId && (
          <Link
            className={`${styles.textLink} ${styles.allWordsLink}`}
            to={`/dibs/results/${r.gameId}`}
            state={{ daily: here, ...(fromHome ? FROM_HOME : {}) }}
          >
            All words →
          </Link>
        )}
      </section>
      {missed.length > 0 && (
        <section className={ui.panel}>
          <span className={styles.kicker}>Best words you missed</span>
          <div className={styles.missedList}>
            <Words words={missed} />
          </div>
        </section>
      )}
    </div>
  );
}

/** "1 word", "31 words". */
const count = (n: number, noun: string) => `${n} ${noun}${n === 1 ? "" : "s"}`;
