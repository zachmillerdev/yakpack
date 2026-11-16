import { useState } from "react";
import type { MyGame } from "../../../lib/apiTypes";
import { useDocumentTitle } from "../../../lib/useDocumentTitle";
import { BallparkShell } from "../Ballpark";
import GameRow from "../components/GameRow";
import Pager, { usePaged } from "../components/Pager";
import { useMyGames } from "../lib/useMyGames";
import ui from "../components/ui.module.css";
import styles from "./pages.module.css";

type Filter = "all" | "daily" | "friends";
const FILTERS: [Filter, string][] = [
  ["all", "All"],
  ["daily", "Daily"],
  ["friends", "Friends"],
];

const isDaily = (g: MyGame) => (g.settings as { mode?: string }).mode === "daily";

/** /games/ballpark/history: the games this browser has finished, newest first. */
export default function History() {
  useDocumentTitle("Your games · Ballpark", "/icons/ballpark.svg");
  const { games, failed } = useMyGames();
  const [filter, setFilter] = useState<Filter>("all");
  const shown = games?.filter((g) => filter === "all" || (isDaily(g) ? filter === "daily" : filter === "friends"));
  const paged = usePaged(shown ?? [], filter);

  return (
    <BallparkShell back={{ to: "/games/ballpark", label: "Ballpark" }}>
      <section className={ui.panel}>
        <div className={styles.historyHead}>
          <h2 className={ui.panelTitle}>Your games</h2>
          {/* Filters only help once there are both kinds (Ballpark's daily isn't out yet). */}
          {!!games?.some(isDaily) && games.some((g) => !isDaily(g)) && (
            <div className={ui.seg} role="group" aria-label="Show">
              {FILTERS.map(([value, label]) => (
                <button key={value} type="button" aria-pressed={filter === value} onClick={() => setFilter(value)}>
                  {label}
                </button>
              ))}
            </div>
          )}
        </div>
        {failed ? (
          <p className={ui.error}>Couldn't load your games. Try again in a moment.</p>
        ) : games == null ? (
          <p className={ui.muted}>Loading…</p>
        ) : games.length === 0 ? (
          <p className={ui.muted}>No finished games yet.</p>
        ) : !shown?.length ? (
          <p className={ui.muted}>{filter === "daily" ? "No daily games yet." : "No games with friends yet."}</p>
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
    </BallparkShell>
  );
}
