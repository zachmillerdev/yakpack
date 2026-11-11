import { Link } from "react-router";
import type { MyGame } from "../../../lib/apiTypes";
import { ordinal } from "../presidents";
import Medal from "./Medal";
import ui from "./ui.module.css";
import styles from "./GameRow.module.css";

/** One finished game in a list: medal or place, "1st of 4 · 10 questions", when, and score. Links to its results. */
export default function GameRow({ game, compact }: { game: MyGame; compact?: boolean }) {
  const multi = game.playerCount > 1 && game.place != null;
  const rounds = (game.settings as { rounds?: number }).rounds;
  return (
    <Link className={`${styles.row} ${compact ? styles.compact : ""}`} to={`/games/ballpark/results/${game.id}`}>
      {/* A medal for the top 3 in a multiplayer game, otherwise the place; nothing for a solo game. */}
      {multi && (
        <span className={styles.medal}>
          {game.place! <= 3 ? <Medal place={game.place as 1 | 2 | 3} size={compact ? 22 : 26} /> : <span className={ui.digits}>{game.place}</span>}
        </span>
      )}
      <span className={styles.main}>
        <span>
          {multi ? `${ordinal(game.place!)} of ${game.playerCount}` : "Solo game"}
          {!compact && rounds != null && <span className={ui.muted}> · {rounds} questions</span>}
        </span>
        <span className={styles.when}>{compact ? formatDay(game.finishedAt) : formatWhen(game.finishedAt)}</span>
      </span>
      <span className={`${ui.digits} ${styles.score}`}>{game.score ?? "–"}</span>
    </Link>
  );
}

export function formatWhen(ms: number): string {
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(ms);
}

function formatDay(ms: number): string {
  return new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" }).format(ms);
}
