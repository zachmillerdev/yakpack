import { useEffect, useState } from "react";
import { nextWait, tryAgain } from "../lib/reload";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { PrayerFlags } from "./PrayerFlags";
import Yak from "./Yak";
import styles from "./YakPack.module.css";

/** In place of a page whose code didn't load (lib/lazyPage.tsx): it reloads by itself a few times, then says so. */
export default function Updating({ error }: { error: unknown }) {
  const [wait] = useState(nextWait);
  const stuck = wait === null;
  useDocumentTitle(`${stuck ? "Won't load" : "Updating…"} · Yak Pack`);
  useEffect(() => {
    if (wait === null) {
      // It's given up: left uncaught, for reportErrors to report.
      void Promise.reject(error);
      return;
    }
    const id = setTimeout(tryAgain, wait);
    return () => clearTimeout(id);
  }, [wait, error]);
  return (
    <div className={styles.page}>
      <PrayerFlags />
      <main className={styles.notFound}>
        <Yak className={styles.yak} />
        <h1>{stuck ? "This page won't load" : "Updating…"}</h1>
        <p>{stuck ? "Check your connection, then try again." : "This page will reload by itself in a few seconds."}</p>
        <button type="button" onClick={tryAgain}>
          {stuck ? "Reload" : "Reload now"}
        </button>
        {stuck && (
          <p>
            {/* A plain link: loading the site afresh can fix it. */}
            Or <a href="/">play another game</a>.
          </p>
        )}
      </main>
    </div>
  );
}
