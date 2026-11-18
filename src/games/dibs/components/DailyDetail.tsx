import { useEffect, useState } from "react";
import type { DibsGameResult } from "../../../lib/apiTypes";
import type { Finished } from "../../../lib/daily/DailyPage";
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

/** A finished Daily's results, beside the score: how many words you found, the hidden word, and the best words you missed. */
export default function DailyDetail({ r }: { r: Finished }) {
  const [game, setGame] = useState<DibsGameResult | null>(null);
  const [failed, setFailed] = useState(false);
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
  const themeName = theme?.title.toLowerCase() ?? "theme";
  return (
    <div className={styles.column}>
      <section className={ui.panel}>
        <p className={styles.stats}>
          {game.words.length === 0
            ? "You didn't find any words."
            : `You found ${count(game.words.length, "word")}, ${themed ? `including ${count(themed, `${themeName} word`)}` : `but no ${themeName} words`}.`}
        </p>
      </section>
      <div className={styles.star}>
        ⭐ {game.hiddenBy ? "You found the best word" : "The best word was"} <b>{game.hidden}</b>
        {game.hiddenBy && ` · +${HIDDEN_POINTS}`}
      </div>
      {game.missed.length > 0 && (
        <section className={ui.panel}>
          <span className={styles.kicker}>Best words you missed</span>
          <div style={{ marginTop: 8 }}>
            <Words words={game.missed} />
          </div>
        </section>
      )}
    </div>
  );
}

/** "1 word", "31 words". */
const count = (n: number, noun: string) => `${n} ${noun}${n === 1 ? "" : "s"}`;
