import { Link } from "react-router";
import { useMyGames } from "../useMyGames";
import GameRow from "./GameRow";
import ui from "./ui.module.css";
import styles from "./RecentGames.module.css";

const SHOWN = 3;

/** The last few games of one kind this browser finished, or nothing until there's one. */
export default function RecentGames({ gameType = "ballpark" }: { gameType?: string }) {
  const { games } = useMyGames(gameType);
  // While loading, something unseen holds its place: with nothing here, Play with friends goes across the page.
  if (!games) return <div hidden />;
  if (!games.length) return null;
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
