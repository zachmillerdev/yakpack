import { useEffect, useState } from "react";
import { Link } from "react-router";
import { fetchNamed } from "../lib/list";
import ui from "../../ballpark/components/ui.module.css";
import styles from "../HerName.module.css";

const DAY_MS = 24 * 60 * 60 * 1000;

/** The home screen's Name them all card: how many you've named so far, and a way back in. */
export default function NameThemAllCard() {
  const [named, setNamed] = useState<Map<number, number> | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchNamed().then(
      (n) => !cancelled && setNamed(n),
      () => !cancelled && setNamed(new Map()),
    );
    return () => {
      cancelled = true;
    };
  }, []);

  const count = named?.size ?? 0;
  const today = named ? [...named.values()].filter((t) => Date.now() - t < DAY_MS).length : 0;
  const share = count ? (100 * count) / __HER_NAME_WOMEN__ : 0;

  return (
    <section className={ui.panel}>
      <h2 className={styles.cardTitle}>Name them all</h2>
      <p className={ui.muted}>No timer. Keep adding to your list, any time.</p>
      <div className={styles.stats}>
        <div className={styles.stat}>
          <b>{named ? count.toLocaleString() : "–"}</b>
          <span>named</span>
        </div>
        <div className={styles.stat}>
          <b>{named ? `+${today}` : "–"}</b>
          <span>today</span>
        </div>
        <div className={styles.stat}>
          <b>{!count ? "0%" : share < 0.1 ? "<0.1%" : `${share < 1 ? share.toFixed(1) : Math.round(share)}%`}</b>
          <span>of {__HER_NAME_WOMEN__.toLocaleString()}</span>
        </div>
      </div>
      <div className={styles.actions}>
        <Link className={`${ui.btn} ${count ? "" : ui.primary}`} to="/her-name/all">
          {count ? "Keep going" : "Start your list"}
        </Link>
      </div>
    </section>
  );
}
