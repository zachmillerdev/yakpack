// The end of a round in a Dibs room: who won, and all its words.
import type { PublicPlayer, RoomView } from "../protocol";
import { HIDDEN_POINTS } from "../settings";
import { getTheme } from "../themes";
import Grid from "./Grid";
import { findPath } from "../solver";
import Words from "./Words";
import { hiddenFinders, nameList, shareLine } from "../lib/finders";
import { ReadyBar, ReadyScore } from "../../../lib/rooms/Ready";
import WordLists from "./WordLists";
import Medal from "../../../lib/ui/Medal";
import ui from "../../../lib/ui/ui.module.css";
import styles from "../Dibs.module.css";
import o from "./Over.module.css";
import { type Send, dot } from "./roomParts";

/** "You 🏆", "Ann and Bob 🏆" in a tie. */
function winnerLine(ranked: PublicPlayer[], you: string): string {
  const top = ranked[0]?.score ?? 0;
  if (!top) return "Nobody scored";
  const winners = ranked.filter((p) => p.score === top);
  return `${winners.length > 2 ? `${winners.length}-way tie` : nameList(winners.map((p) => (p.id === you ? "You" : p.name)))} 🏆`;
}

/**
 * The end of a round: the standings, with what's next, beside the grid with the best word traced (under them on a
 * phone), and the best theme words nobody found.
 */
export function Over({ room, you, send, onAllWords }: { room: RoomView; you: string; send: Send; onAllWords: () => void }) {
  const grid = room.grid;
  const ranked = [...room.players].sort((a, b) => b.score - a.score);
  const finders = hiddenFinders(room, you);
  const theme = grid ? getTheme(grid.theme) : undefined;
  const share = room.settings.mode === "share";
  return (
    <div className={o.over}>
      <section className={ui.panel}>
        <h2 className={o.title}>{winnerLine(ranked, you)}</h2>
        <ol className={o.rows}>
          {ranked.map((p) => {
            const place = 1 + ranked.filter((other) => other.score > p.score).length;
            return (
              <li key={p.id} className={p.id === you ? o.mine : ""}>
                <span className={o.place}>{place <= 3 && p.score > 0 ? <Medal place={place as 1 | 2 | 3} /> : place}</span>
                {dot(p)}
                <span className={o.name}>
                  {p.id === you ? "You" : p.name}
                  {share && <small className={styles.standSub}>{shareLine(room, p.id)}</small>}
                </span>
                <ReadyScore check={room.ready} id={p.id}>
                  <span className={o.points}>{p.score}</span>
                </ReadyScore>
              </li>
            );
          })}
        </ol>
        <ReadyBar className={o.ready} room={room} you={you} send={send} again />
      </section>
      {grid && (
        <section className={`${ui.panel} ${o.best}`}>
          <Grid
            letters={grid.letters}
            size={grid.size}
            still
            trace={{ word: grid.hidden, path: findPath(grid.letters, grid.hidden) ?? [] }}
          />
          <span className={`${styles.kicker} ${o.bestLabel}`}>Best word</span>
          <b className={o.bestWord}>{grid.hidden}</b>
          <span className={o.finders}>{finders ? `${finders} · +${HIDDEN_POINTS}` : "Nobody found it"}</span>
        </section>
      )}
      <section className={`${ui.panel} ${o.missed}`}>
        {room.missed.length > 0 && (
          <>
            <span className={styles.kicker}>
              <span aria-hidden="true">{theme?.emoji}</span> {theme?.title} words nobody found
            </span>
            <Words words={room.missed} />
          </>
        )}
        <button className={`${styles.textLink} ${styles.linkButton}`} type="button" onClick={onAllWords}>
          All words →
        </button>
      </section>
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
