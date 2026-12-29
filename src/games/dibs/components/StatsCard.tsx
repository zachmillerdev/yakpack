import { useEffect, useState } from "react";
import type { DibsStats } from "../../../lib/apiTypes";
import { fetchStats } from "../lib/api";
import ui from "../../../lib/ui/ui.module.css";
import styles from "../Dibs.module.css";

/** The home screen's record of your games with friends: how many, and your 1st, 2nd and 3rd places. Nothing until
 * you've played one. */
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

  if (!stats?.played) return null;

  const tiles: [string, number, string?][] = [
    ["Played", stats.played],
    ["🥇 1st", stats.first, styles.statFirst],
    ["🥈 2nd", stats.second],
    ["🥉 3rd", stats.third],
  ];
  return (
    <section className={`${ui.panel} ${className}`}>
      <h2 className={styles.cardTitle}>Your games</h2>
      <p className={ui.muted}>Played with friends</p>
      <dl className={styles.statTiles}>
        {tiles.map(([label, n, extra]) => (
          <div key={label} className={`${styles.stat} ${extra ?? ""}`}>
            <dt>{label}</dt>
            <dd>{n}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
