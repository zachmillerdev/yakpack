import type { MyGame } from "../../../lib/apiTypes";
import { useDocumentTitle } from "../../../lib/useDocumentTitle";
import GameRow from "../../ballpark/components/GameRow";
import { useMyGames } from "../../ballpark/lib/useMyGames";
import ui from "../../ballpark/components/ui.module.css";
import styles from "../../ballpark/pages/pages.module.css";
import { SliceShell } from "../Slice";

/** /games/slice/history: the Slice games this browser has finished, newest first. */
export default function History() {
  useDocumentTitle("Your games · Slice", "/icons/slice.svg");
  const { games, failed } = useMyGames("slice");

  return (
    <SliceShell back={{ to: "/games/slice", label: "Slice" }}>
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
    </SliceShell>
  );
}
