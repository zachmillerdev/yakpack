import { useEffect, useState } from "react";
import { useLocation, useParams } from "react-router";
import type { DibsGameResult } from "../../../lib/apiTypes";
import { longDate } from "../../../lib/daily/daily";
import { useDocumentTitle } from "../../../lib/useDocumentTitle";
import { getTheme } from "../themes";
import { fetchGame } from "../lib/api";
import Grid from "../components/Grid";
import { findPath } from "../solver";
import WordLists from "../components/WordLists";
import { DibsShell } from "../Dibs";
import ui from "../../ballpark/components/ui.module.css";
import styles from "../Dibs.module.css";

/**
 * /dibs/results/:id: one Daily's game. The grid, the words found, and the best words missed. Opened from the Daily's
 * results ("All words"), it shows only the words: the rest is on the screen you came from. (Games with friends aren't
 * kept: their "All words" is in the room.)
 */
export default function Results() {
  useDocumentTitle("Results · Dibs", "/icons/dibs.svg");
  const { id = "" } = useParams();
  const [game, setGame] = useState<DibsGameResult | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    fetchGame(id).then(setGame, () => setFailed(true));
  }, [id]);

  // Opened from the Daily's results: back goes to them.
  const from = useLocation().state as { daily?: unknown } | null;
  const dailyPage = typeof from?.daily === "string" && /^\/dibs\/daily\/[0-9-]+$/.test(from.daily) ? from.daily : null;
  const back = dailyPage ? { to: dailyPage, label: "Results" } : { to: "/dibs", label: "Dibs" };
  if (!game) {
    return (
      <DibsShell back={back}>
        <section className={ui.panel}>
          <p className={failed ? ui.error : ui.muted}>{failed ? "Couldn't find that game." : "Loading…"}</p>
        </section>
      </DibsShell>
    );
  }

  const theme = getTheme(game.theme);
  const you = game.players.find((p) => p.isYou);
  const player = game.players[0];
  const badge = (
    <span className={`${styles.themeBadge} ${styles.resultsTheme}`}>
      <span aria-hidden="true">{theme?.emoji}</span> {theme?.title ?? game.theme}
    </span>
  );
  const words = (
    <WordLists found={game.words} hidden={game.hidden} hiddenFound={!!game.hiddenBy} missed={game.missed} missedLabel="Best words missed" />
  );

  // Opened from the Daily's results: just the words.
  if (dailyPage) {
    return (
      <DibsShell back={back} logo={false}>
        {badge}
        <div className={`${styles.column} ${styles.allWords}`}>{words}</div>
      </DibsShell>
    );
  }

  // The page says "Daily #12", like the Daily's results, so it skips the logo too.
  return (
    <DibsShell back={back} logo={false}>
      <div>
        <span className={styles.kicker}>
          Daily #{game.number} · {longDate(game.day!)}
        </span>
        {badge}
        <h2 className={styles.overTitle}>
          {you ? "You" : (player?.name ?? "They")} scored {player?.score ?? 0}
        </h2>
      </div>
      <div className={styles.overGrid}>
        <div className={styles.column}>
          <section className={ui.panel}>
            <Grid
              letters={game.letters}
              size={game.size}
              still
              trace={{ word: game.hidden, path: findPath(game.letters, game.hidden) ?? [] }}
              className={styles.mini}
            />
          </section>
        </div>
        <div className={styles.column}>{words}</div>
      </div>
    </DibsShell>
  );
}
