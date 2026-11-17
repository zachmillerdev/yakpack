import { useEffect, useState } from "react";
import type { DibsStats } from "../../../lib/apiTypes";
import { fetchStats } from "../lib/api";
import ui from "../../ballpark/components/ui.module.css";
import styles from "../Dibs.module.css";

/** The home screen's record of your games with friends: how many, and your 1st, 2nd and 3rd places. */
export default function StatsCard({ className = "" }: { className?: string }) {
  const [stats, setStats] = useState<DibsStats | null>(null);
  useEffect(() => {
    let cancelled = false;
    fetchStats().then(
      (s) => !cancelled && setStats(s),
      () => {},
    );
    return () => {
      cancelled = true;
    };
  }, []);

  const tiles: [string, number | undefined, string?][] = [
    ["Played", stats?.played],
    ["🥇 1st", stats?.first, styles.statFirst],
    ["🥈 2nd", stats?.second],
    ["🥉 3rd", stats?.third],
  ];
  return (
    <section className={`${ui.panel} ${className}`} aria-busy={!stats}>
      <h2 className={styles.cardTitle}>Your games</h2>
      <p className={ui.muted}>{stats && !stats.played ? "Play with friends to start your record." : "Played with friends"}</p>
      <dl className={styles.statTiles}>
        {tiles.map(([label, n, extra]) => (
          <div key={label} className={`${styles.stat} ${extra ?? ""}`}>
            <dt>{label}</dt>
            <dd>{n ?? "–"}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
