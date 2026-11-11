import type { MyGame } from "../../../lib/apiTypes";
import { useDocumentTitle } from "../../../lib/useDocumentTitle";
import { BallparkShell } from "../Ballpark";
import GameRow from "../components/GameRow";
import { useMyGames } from "../lib/useMyGames";
import ui from "../components/ui.module.css";
import styles from "./pages.module.css";

/** /games/ballpark/history: the games this browser has finished, newest first. */
export default function History() {
  useDocumentTitle("Your games · Ballpark");
  const { games, failed } = useMyGames();

  return (
    <BallparkShell back={{ to: "/games/ballpark", label: "Ballpark" }}>
      <section className={ui.panel}>
        <h2 className={ui.panelTitle}>Your games</h2>
        {failed ? (
          <p className={ui.error}>Couldn't load your games. Try again in a moment.</p>
        ) : games == null ? (
          <p className={ui.muted}>Loading…</p>
        ) : games.length === 0 ? (
          <p className={ui.muted}>No finished games yet. Games you finish in a room show up here.</p>
        ) : (
          <ul className={styles.games}>
            {games.map((g: MyGame) => (
              <li key={g.id}>
                <GameRow game={g} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </BallparkShell>
  );
}
