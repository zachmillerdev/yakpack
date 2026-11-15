import { useEffect, useState } from "react";
import { Link } from "react-router";
import type { DailyLeftover } from "../../../lib/apiTypes";
import { useDocumentTitle } from "../../../lib/useDocumentTitle";
import { shortDate } from "../../../lib/daily/daily";
import { fetchLeftovers } from "../lib/dailyApi";
import ui from "../../ballpark/components/ui.module.css";
import styles from "../components/Daily.module.css";
import { SliceShell } from "../Slice";

type Filter = "all" | "missed" | "played";

/**
 * /games/slice/leftovers: every pie before today, newest first. Play the ones you missed (they count toward that
 * day's results, but not your streak), or look back at your results.
 */
export default function Leftovers() {
  useDocumentTitle("Leftovers · Slice", "/icons/slice.svg");
  const [days, setDays] = useState<DailyLeftover[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [filter, setFilter] = useState<Filter>("all");

  useEffect(() => {
    fetchLeftovers().then(setDays, () => setFailed(true));
  }, []);

  const missed = days?.filter((d) => !d.play?.finished) ?? [];
  const shown = days?.filter((d) => filter === "all" || (filter === "missed") === !d.play?.finished) ?? [];

  return (
    <SliceShell back={{ to: "/games/slice", label: "Slice" }}>
      <section className={ui.panel}>
        <h2 className={ui.panelTitle}>Leftovers</h2>
        <p className={ui.muted}>Earlier pies. Play the ones you missed: they count toward that day's results.</p>
        <div className={`${ui.seg} ${styles.filters}`} role="group" aria-label="Show">
          {(
            [
              ["all", "All"],
              ["missed", `Missed${days ? ` (${missed.length})` : ""}`],
              ["played", "Played"],
            ] as const
          ).map(([key, label]) => (
            <button key={key} type="button" aria-pressed={filter === key} onClick={() => setFilter(key)}>
              {label}
            </button>
          ))}
        </div>
        {failed ? (
          <p className={ui.error}>Couldn't load the Leftovers. Try again in a moment.</p>
        ) : !days ? (
          <p className={ui.muted}>Loading…</p>
        ) : !shown.length ? (
          <p className={ui.muted}>
            {!days.length ? "No leftovers yet: the first pie is today's." : filter === "missed" ? "You haven't missed any. Nice!" : "Nothing here yet."}
          </p>
        ) : (
          <ul className={styles.list}>
            {shown.map((d) => (
              <li key={d.day} className={styles.row}>
                <div>
                  <div className={styles.rowTitle}>Leftover #{d.number}</div>
                  <div className={styles.rowSub}>
                    {shortDate(d.day)}
                    {d.play?.finished
                      ? ` · ${d.play.total}${d.play.top != null ? ` · Top ${d.play.top}%` : ""}`
                      : d.play
                        ? " · started"
                        : " · missed"}
                  </div>
                </div>
                <Link
                  className={`${ui.btn} ${styles.linkBtn} ${d.play?.finished ? "" : `${ui.primary} ${styles.onAmber}`} ${styles.small}`}
                  to={`/games/slice/daily/${d.day}`}
                >
                  {d.play?.finished ? "Results" : d.play ? "Continue" : "Play"}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </SliceShell>
  );
}
