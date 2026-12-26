// The end of a round in a Dibs room: who won, and all its words.
import type { RoomView } from "../protocol";
import { HIDDEN_POINTS } from "../settings";
import { getTheme } from "../themes";
import Grid from "./Grid";
import { findPath } from "../solver";
import Words from "./Words";
import { hiddenFinders, shareLine } from "../lib/finders";
import WordLists from "./WordLists";
import ui from "../../../lib/ui/ui.module.css";
import styles from "../Dibs.module.css";
import { type Send, dot } from "./roomParts";

const MEDALS = ["🥇", "🥈", "🥉"];

/**
 * The end of a round: a winner card (the theme, who won, the standings and what's next), then the grid with the hidden
 * word traced, and the best words nobody called dibs on.
 */
export function Over({
  room,
  you,
  isHost,
  send,
  onAllWords,
}: {
  room: RoomView;
  you: string;
  isHost: boolean;
  send: Send;
  onAllWords: () => void;
}) {
  const grid = room.grid;
  const ranked = [...room.players].sort((a, b) => b.score - a.score);
  const top = ranked[0];
  const tie = ranked.length > 1 && ranked[1].score === top?.score;
  const host = room.players.find((p) => p.isHost);
  const finders = hiddenFinders(room, you);
  const theme = grid ? getTheme(grid.theme) : undefined;
  const share = room.settings.mode === "share";
  let place = 0;
  return (
    <div className={styles.column}>
      <section className={`${ui.panel} ${styles.winnerCard}`}>
        {grid && (
          <span className={styles.themeBadge}>
            <span aria-hidden="true">{theme?.emoji}</span> {theme?.title ?? grid.theme}
          </span>
        )}
        <h2 className={styles.overTitle}>
          {!top || top.score === 0 ? (
            "Time!"
          ) : tie ? (
            <span className={styles.nowrap}>It's a tie! 🎉</span>
          ) : (
            <>
              {top.id === you ? "You" : top.name} <span className={styles.nowrap}>{top.id === you ? "win" : "wins"}! 🎉</span>
            </>
          )}
        </h2>
        <ol className={`${styles.standings} ${styles.winnerList}`}>
          {ranked.map((p, i) => {
            if (i === 0 || p.score !== ranked[i - 1].score) place = i;
            return (
              <li key={p.id} className={place === 0 && p.score > 0 ? styles.first : ""}>
                <span aria-hidden="true">{MEDALS[place] ?? dot(p)}</span>
                <span>
                  {p.name}
                  {p.id === you && " (you)"}
                  {share && <small className={styles.standSub}>{shareLine(room, p.id)}</small>}
                </span>
                <span className={styles.pts}>{p.score}</span>
              </li>
            );
          })}
        </ol>
        {isHost ? (
          <div className={styles.winnerActions}>
            <button className={`${ui.btn} ${ui.primary}`} type="button" onClick={() => send({ type: "playAgain" })}>
              Play again
            </button>
            <button className={ui.btn} type="button" onClick={() => send({ type: "lobby" })}>
              Change settings
            </button>
          </div>
        ) : (
          <p className={styles.waiting}>Waiting for {host?.name ?? "the host"} to start the next game…</p>
        )}
      </section>
      <div className={`${styles.overGrid} ${styles.even}`}>
        {grid && (
          <section className={ui.panel}>
            <Grid
              letters={grid.letters}
              size={grid.size}
              still
              trace={{ word: grid.hidden, path: findPath(grid.letters, grid.hidden) ?? [] }}
              className={styles.mini}
            />
            <p className={styles.hiddenCaption}>
              ⭐ {finders ? `${finders} found the best word:` : "Nobody found the best word:"} <b>{grid.hidden}</b>
              {finders && ` · +${HIDDEN_POINTS}`}
            </p>
          </section>
        )}
        <section className={ui.panel}>
          {room.missed.length > 0 && (
            <>
              <span className={styles.kicker}>{share ? "Nobody found" : "Nobody called dibs on"}</span>
              <div className={styles.missedChips}>
                <Words words={room.missed} />
              </div>
            </>
          )}
          <button className={`${styles.textLink} ${styles.linkButton}`} type="button" onClick={onAllWords}>
            All words →
          </button>
        </section>
      </div>
    </div>
  );
}

/**
 * "All words" for the round just played, in the room: every word called, in its finder's colour, and the best ones
 * nobody called. It's only here until the next round (nothing about the words is saved).
 */
export function AllWords({ room, onBack }: { room: RoomView; onBack: () => void }) {
  const grid = room.grid!;
  const theme = getTheme(grid.theme);
  const byId = new Map(room.players.map((p) => [p.id, p]));
  // (A word several players found, in Share, has no one colour: no dot.)
  const found = room.claims.map((c) => ({
    word: c.word,
    points: c.points,
    theme: c.theme,
    hidden: c.hidden,
    color: c.also?.length ? undefined : byId.get(c.by)?.color,
  }));
  const legend = [
    ...new Map(
      room.claims.flatMap((c) => {
        const p = c.also?.length ? undefined : byId.get(c.by);
        return p ? [[p.name, p.color] as [string, number]] : [];
      }),
    ).entries(),
  ];
  return (
    <div className={styles.column}>
      <button className={`${styles.back} ${styles.linkButton}`} type="button" onClick={onBack}>
        ← Results
      </button>
      <span className={`${styles.themeBadge} ${styles.resultsTheme}`}>
        <span aria-hidden="true">{theme?.emoji}</span> {theme?.title ?? grid.theme}
      </span>
      <div className={`${styles.column} ${styles.allWords}`}>
        <WordLists
          found={found}
          hidden={grid.hidden}
          hiddenFound={!!room.hiddenBy}
          missed={room.missed}
          missedLabel={room.settings.mode === "share" ? "Nobody found" : "Nobody called dibs on"}
          legend={legend}
        />
      </div>
    </div>
  );
}
