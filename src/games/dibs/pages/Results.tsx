import { useEffect, useState } from "react";
import { useLocation, useParams } from "react-router";
import type { DibsGameResult } from "../../../lib/apiTypes";
import { longDate } from "../../../lib/daily/daily";
import { useDocumentTitle } from "../../../lib/useDocumentTitle";
import { HIDDEN_POINTS } from "../settings";
import { CODE_PATTERN } from "../protocol";
import { getTheme } from "../themes";
import { fetchGame } from "../lib/api";
import Grid from "../components/Grid";
import { findPath } from "../solver";
import Words from "../components/Words";
import { DibsShell } from "../Dibs";
import ui from "../../ballpark/components/ui.module.css";
import styles from "../Dibs.module.css";

const MEDALS = ["🥇", "🥈", "🥉"];

/**
 * /dibs/results/:id: one finished game, Daily or with friends. The grid, who found what, and the best words nobody found.
 * Opened from a room's game-over screen ("All words"), it shows only the words: the rest is on the screen you came from.
 */
export default function Results() {
  useDocumentTitle("Results · Dibs", "/icons/dibs.svg");
  const { id = "" } = useParams();
  const [game, setGame] = useState<DibsGameResult | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    fetchGame(id).then(setGame, () => setFailed(true));
  }, [id]);

  // Opened from a room's game-over screen, or from the Daily's results: back goes to those results.
  const from = useLocation().state as { room?: unknown; daily?: unknown } | null;
  const room = from?.room;
  const fromRoom = typeof room === "string" && CODE_PATTERN.test(room);
  const dailyPage = typeof from?.daily === "string" && /^\/dibs\/daily\/[0-9-]+$/.test(from.daily) ? from.daily : null;
  const back = fromRoom
    ? { to: `/dibs?room=${room}`, label: "Results" }
    : dailyPage
      ? { to: dailyPage, label: "Results" }
      : { to: "/dibs", label: "Dibs" };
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
  const daily = game.mode === "daily";
  const you = game.players.find((p) => p.isYou);
  const winner = game.players[0];
  const title = daily
    ? `${you ? "You" : (winner?.name ?? "They")} scored ${winner?.score ?? 0}`
    : game.players.length > 1 && game.players[1].score === winner?.score
      ? "It's a tie!"
      : `${winner?.isYou ? "You" : winner?.name} won`;

  const badge = (
    <span className={`${styles.themeBadge} ${styles.resultsTheme}`}>
      <span aria-hidden="true">{theme?.emoji}</span> {theme?.title ?? game.theme}
    </span>
  );
  const words = (
    <>
      <div className={styles.star}>
        ⭐{" "}
        {game.hiddenBy
          ? `${daily ? (you ? "You" : game.hiddenBy) : game.hiddenBy} found the best word`
          : daily
            ? "The best word was"
            : "Nobody found the best word"}{" "}
        <b>{game.hidden}</b>
        {game.hiddenBy && ` · +${HIDDEN_POINTS}`}
      </div>
      <section className={ui.panel}>
        <span className={styles.kicker}>
          {game.words.length} {game.words.length === 1 ? "word" : "words"} found
        </span>
        <div style={{ marginTop: 8 }}>
          <Words words={game.words} />
        </div>
      </section>
      {game.missed.length > 0 && (
        <section className={ui.panel}>
          <span className={styles.kicker}>{daily ? "Best words missed" : "Nobody called dibs on"}</span>
          <div style={{ marginTop: 8 }}>
            <Words words={game.missed} />
          </div>
        </section>
      )}
    </>
  );

  if (fromRoom) {
    return (
      <DibsShell back={back} logo={false}>
        {badge}
        <div className={`${styles.column} ${styles.allWords}`}>{words}</div>
      </DibsShell>
    );
  }

  // A Daily's page says "Daily #12", like the Daily's results, so it skips the logo too.
  return (
    <DibsShell back={back} logo={!daily}>
      <div>
        {daily && (
          <span className={styles.kicker}>
            Daily #{game.number} · {longDate(game.day!)}
          </span>
        )}
        {badge}
        <h2 className={styles.overTitle}>{title}</h2>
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
          {!daily && (
            <section className={ui.panel}>
              <ol className={styles.standings}>
                {game.players.map((p) => (
                  <li key={p.player}>
                    <span aria-hidden="true">{MEDALS[p.place - 1] ?? "·"}</span>
                    <span>
                      {p.name}
                      {p.isYou && " (you)"}
                    </span>
                    <span className={styles.pts}>{p.score}</span>
                  </li>
                ))}
              </ol>
            </section>
          )}
        </div>
        <div className={styles.column}>{words}</div>
      </div>
    </DibsShell>
  );
}
