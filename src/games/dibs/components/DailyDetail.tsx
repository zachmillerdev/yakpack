import { useEffect, useState } from "react";
import type { DibsGameResult } from "../../../lib/apiTypes";
import type { Finished } from "../../../lib/daily/DailyPage";
import { HIDDEN_POINTS } from "../settings";
import { getTheme } from "../themes";
import { fetchGame } from "../lib/api";
import Words from "./Words";
import ui from "../../ballpark/components/ui.module.css";
import styles from "../Dibs.module.css";

/** A finished Daily's results, beside the score: the hidden word, and the best words you missed. */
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
  return (
    <div className={styles.column}>
      <section className={ui.panel}>
        <span className={styles.kicker}>
          {theme?.emoji} {theme?.title ?? game.theme}
        </span>
        <p className={styles.stats}>
          {game.words.length} {game.words.length === 1 ? "word" : "words"} · {themed} {theme?.title.toLowerCase() ?? "theme"}{" "}
          {themed === 1 ? "word" : "words"}
        </p>
      </section>
      <div className={styles.star}>
        ⭐ {game.hiddenBy ? "You found the hidden word" : "The hidden word was"} <b>{game.hidden}</b>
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
