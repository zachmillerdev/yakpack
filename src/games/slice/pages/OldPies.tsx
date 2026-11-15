import { useEffect, useState } from "react";
import { Link } from "react-router";
import type { DailyLeftover } from "../../../lib/apiTypes";
import { useDocumentTitle } from "../../../lib/useDocumentTitle";
import { dailyDay, shortDate } from "../../../lib/daily/daily";
import { fetchLeftovers } from "../lib/dailyApi";
import Pager, { usePaged } from "../../ballpark/components/Pager";
import ui from "../../ballpark/components/ui.module.css";
import styles from "../components/Daily.module.css";
import { SliceShell } from "../Slice";

type Filter = "all" | "played" | "notPlayed";

/**
 * /games/slice/old-pies: every pie so far, today's included, newest first. Play the ones you missed (they count toward that
 * day's results, but not your streak), or look back at your results.
 */
export default function OldPies() {
  useDocumentTitle("Old pies · Slice", "/icons/slice.svg");
  const [days, setDays] = useState<DailyLeftover[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [filter, setFilter] = useState<Filter>("all");

  useEffect(() => {
    fetchLeftovers().then(setDays, () => setFailed(true));
  }, []);

  const shown = days?.filter((d) => filter === "all" || (filter === "notPlayed") === !d.play?.finished) ?? [];
  const today = dailyDay();
  const paged = usePaged(shown, filter);

  return (
    <SliceShell back={{ to: "/games/slice", label: "Slice" }}>
      <section className={`${ui.panel} ${styles.oldPies}`}>
        <h2 className={ui.panelTitle}>Old pies</h2>
        <div className={`${ui.seg} ${styles.filters}`} role="group" aria-label="Show">
          {(
            [
              ["all", "All"],
              ["played", "Played"],
              ["notPlayed", "Not played"],
            ] as const
          ).map(([key, label]) => (
            <button key={key} type="button" aria-pressed={filter === key} onClick={() => setFilter(key)}>
              {label}
            </button>
          ))}
        </div>
        {failed ? (
          <p className={ui.error}>Couldn't load the old pies. Try again in a moment.</p>
        ) : !days ? (
          <p className={ui.muted}>Loading…</p>
        ) : !shown.length ? (
          <p className={ui.muted}>
            {!days.length ? "No pies yet." : filter === "notPlayed" ? "You've played every pie. Nice!" : "Nothing here yet."}
          </p>
        ) : (
          <>
            <ul className={styles.list}>
              {paged.items.map((d) => (
                <li key={d.day} className={styles.row}>
                  <div>
                    <div className={styles.rowTitle}>Daily pie #{d.number}</div>
                    <div className={styles.rowSub}>
                      {d.day === today ? "Today" : shortDate(d.day)}
                      {d.play?.finished
                        ? ` · ${d.play.total}${d.play.top != null ? ` · Top ${d.play.top}%` : ""}`
                        : d.play
                          ? " · started"
                          : d.day === today
                            ? " · not played yet"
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
            <Pager {...paged} />
          </>
        )}
      </section>
    </SliceShell>
  );
}
