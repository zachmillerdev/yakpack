import { Link } from "react-router";
import type { MyGame } from "../../../lib/apiTypes";
import { ordinal } from "../presidents";
import Medal from "./Medal";
import ui from "./ui.module.css";
import styles from "./GameRow.module.css";

/**
 * One finished game in a list, linking to its results. For Ballpark, a tag says what kind of game it was ("Lineup"
 * or "Friends"); then how you did ("#142 · Top 27%" or "1st of 4"), when, and your score. Also used for Slice,
 * whose games are always with friends, so it gets no tag.
 */
export default function GameRow({ game, compact }: { game: MyGame; compact?: boolean }) {
  const settings = game.settings as {
    rounds?: number | unknown[];
    mode?: string;
    day?: number | string;
    number?: number;
    categories?: unknown[];
    questions?: unknown[];
  };
  const slice = game.gameType === "slice";
  const daily = settings.mode === "daily";
  // Wildcard keeps each round in `rounds`; the others, how many there were.
  const rounds = Array.isArray(settings.rounds) ? settings.rounds.length : settings.rounds;
  const count = slice
    ? (settings.categories?.length ?? rounds)
    : (rounds ?? (Array.isArray(settings.questions) ? settings.questions.length : undefined));
  const countLabel = slice
    ? count === 1
      ? "category"
      : "categories"
    : game.gameType === "offside" || game.gameType === "wildcard"
      ? "rounds"
      : "questions";
  const multi = !daily && game.playerCount > 1 && game.place != null;
  return (
    <Link
      className={`${styles.row} ${compact ? styles.compact : ""}`}
      // A daily opens its results (Top % and curve); everything else, its game summary.
      to={daily && settings.day ? `/${game.gameType}/daily/${settings.day}` : `/${game.gameType}/results/${game.id}`}
    >
      {/* Daily games get a calendar. Room games: a medal for the top 3, otherwise the place. */}
      {daily ? (
        <span className={`${styles.medal} ${styles.daily}`} title="Daily lineup">
          <CalendarIcon />
        </span>
      ) : (
        multi && (
          <span className={styles.medal}>
            {game.place! <= 3 ? (
              <Medal place={game.place as 1 | 2 | 3} size={compact ? 22 : 26} />
            ) : (
              <span className={ui.digits}>{game.place}</span>
            )}
          </span>
        )
      )}
      <span className={styles.main}>
        <span className={styles.line}>
          {!slice && (daily || multi) && (
            <span className={`${styles.kind} ${daily ? styles.kindDaily : ""}`}>
              {daily
                ? game.gameType === "ballpark" || game.gameType === "offside"
                  ? "Lineup"
                  : game.gameType === "wildcard"
                    ? "Hand"
                    : "Daily"
                : "Friends"}
            </span>
          )}
          <span>
            {daily
              ? [
                  slice ? `Daily pie #${settings.number ?? ""}` : `#${settings.number ?? ""}`,
                  game.topPercent ? `Top ${game.topPercent}%` : null,
                ]
                  .filter(Boolean)
                  .join(" · ") || "Today"
              : multi && `${ordinal(game.place!)} of ${game.playerCount}`}
            {!compact && count != null && (
              <span className={`${ui.muted} ${styles.rounds}`}>
                {" "}
                · {count} {countLabel}
              </span>
            )}
          </span>
        </span>
        <span className={styles.when}>{compact ? formatDay(game.finishedAt) : formatWhen(game.finishedAt)}</span>
      </span>
      <span className={`${ui.digits} ${styles.score}`}>{game.score ?? "–"}</span>
    </Link>
  );
}

function CalendarIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="3.5" y="5" width="17" height="15.5" rx="2.5" />
      <path d="M3.5 10h17M8 3v4M16 3v4" />
    </svg>
  );
}

export function formatWhen(ms: number): string {
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(ms);
}

function formatDay(ms: number): string {
  return new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" }).format(ms);
}
