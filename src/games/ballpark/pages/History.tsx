import { useEffect, useState } from "react";
import { Link } from "react-router";
import type { MyGame } from "../../../lib/apiTypes";
import { ensureSession } from "../../../lib/session";
import { useDocumentTitle } from "../../../lib/useDocumentTitle";
import { ordinal } from "../presidents";
import { BallparkShell } from "../Ballpark";
import Medal from "../components/Medal";
import ui from "../components/ui.module.css";
import styles from "./pages.module.css";

/** /games/ballpark/history: the games this browser has finished, newest first. */
export default function History() {
  useDocumentTitle("Your games · Ballpark");
  const [games, setGames] = useState<MyGame[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    ensureSession()
      .then(() => fetch("/api/me/games"))
      .then((res) => (res.ok ? (res.json() as Promise<MyGame[]>) : Promise.reject(new Error(String(res.status)))))
      .then((list) => !cancelled && setGames(list.filter((g) => g.gameType === "ballpark")))
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <BallparkShell back={{ to: "/games/ballpark", label: "Ballpark" }}>
      <section className={ui.panel}>
        <h2 className={ui.panelTitle}>Your games</h2>
        {failed ? (
          <p className={ui.error}>Couldn't load your games. Try again in a moment.</p>
        ) : games == null ? (
          <p className={ui.muted}>Loading…</p>
        ) : games.length === 0 ? (
          <p className={ui.muted}>No finished games yet. Games you finish in a room show up here.</p>
        ) : (
          <ul className={styles.games}>
            {games.map((g) => {
              const settings = g.settings as { rounds?: number; timer?: number };
              return (
                <li key={g.id}>
                  <Link className={styles.gameRow} to={`/games/ballpark/results/${g.id}`}>
                    <span className={styles.medalSlot}>
                      {g.place != null && g.place <= 3 && g.playerCount > 1 ? <Medal place={g.place as 1 | 2 | 3} size={26} /> : null}
                    </span>
                    <span className={styles.gameMain}>
                      <span>
                        {g.playerCount > 1 && g.place != null ? `${ordinal(g.place)} of ${g.playerCount}` : "Solo game"}
                        <span className={ui.muted}> · {settings.rounds ?? "?"} questions</span>
                      </span>
                      <span className={styles.when}>{formatWhen(g.finishedAt)}</span>
                    </span>
                    <span className={`${ui.digits} ${styles.gameScore}`}>{g.score ?? "–"}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
        <p className={styles.note}>Games are saved to this browser's guest account. Clearing cookies starts a fresh history.</p>
      </section>
    </BallparkShell>
  );
}

export function formatWhen(ms: number): string {
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(ms);
}
