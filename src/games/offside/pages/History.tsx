import type { MyGame } from "../../../lib/apiTypes";
import { useDocumentTitle } from "../../../lib/useDocumentTitle";
import GameRow from "../../../lib/ui/GameRow";
import Pager, { usePaged } from "../../../lib/ui/Pager";
import { useMyGames } from "../../../lib/useMyGames";
import ui from "../../../lib/ui/ui.module.css";
import styles from "../../../lib/ui/pages.module.css";
import { OffsideShell } from "../Offside";

/** /offside/history: the Offside games this browser has finished (Dailies and with friends), newest first. */
export default function History() {
  useDocumentTitle("Your games · Offside", "/icons/offside.svg");
  const { games, failed } = useMyGames("offside");
  const paged = usePaged(games ?? []);

  return (
    <OffsideShell back={{ to: "/offside", label: "Offside" }}>
      <section className={ui.panel}>
        <h2 className={ui.panelTitle}>Your games</h2>
        {failed ? (
          <p className={ui.error}>Couldn't load your games. Try again in a moment.</p>
        ) : games == null ? (
          <p className={ui.muted}>Loading…</p>
        ) : games.length === 0 ? (
          <p className={ui.muted}>No finished games yet.</p>
        ) : (
          <>
            <ul className={styles.games}>
              {paged.items.map((g: MyGame) => (
                <li key={g.id}>
                  <GameRow game={g} />
                </li>
              ))}
            </ul>
            <Pager {...paged} />
          </>
        )}
      </section>
    </OffsideShell>
  );
}
