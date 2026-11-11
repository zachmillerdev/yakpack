import { Link } from "react-router";
import { useMyGames } from "../lib/useMyGames";
import GameRow from "./GameRow";
import ui from "./ui.module.css";
import styles from "./RecentGames.module.css";

const SHOWN = 3;

/** The last few games this browser finished. Shows nothing until there's at least one. */
export default function RecentGames() {
  const { games } = useMyGames();
  if (!games?.length) return null;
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
      <Link className={styles.all} to="/games/ballpark/history">
        See all{games.length > SHOWN ? ` ${games.length}` : ""} →
      </Link>
    </section>
  );
}
