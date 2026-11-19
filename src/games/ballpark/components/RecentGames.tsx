import { Link } from "react-router";
import { useMyGames } from "../lib/useMyGames";
import GameRow from "./GameRow";
import ui from "./ui.module.css";
import styles from "./RecentGames.module.css";

const SHOWN = 3;

/** The last few games of one kind this browser finished, or a note saying they'll show up here. */
export default function RecentGames({
  gameType = "ballpark",
  hideWhenEmpty = false,
}: {
  gameType?: string;
  /** Show nothing at all, rather than the "No games yet" note, until there's a game (Slice's home). */
  hideWhenEmpty?: boolean;
}) {
  const { games } = useMyGames(gameType);
  // Nothing while loading (or if loading failed), so the empty message doesn't flash up for returning players.
  if (!games) return null;
  if (!games.length) {
    if (hideWhenEmpty) return null;
    return (
      <section className={ui.panel}>
        <h2 className={ui.panelTitle}>Recent games</h2>
        <p className={ui.muted}>No games yet. Games you finish show up here.</p>
      </section>
    );
  }
  return (
    <section className={ui.panel}>
      <h2 className={ui.panelTitle}>Recent games</h2>
      <ul className={styles.list}>
        {games.slice(0, SHOWN).map((g) => (
          <li key={g.id}>
            <GameRow game={g} compact />
          </li>
        ))}
      </ul>
      <Link className={styles.all} to={`/${gameType}/history`}>
        See all →
      </Link>
    </section>
  );
}
