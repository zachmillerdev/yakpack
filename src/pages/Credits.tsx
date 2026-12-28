import { Link } from "react-router";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { PrayerFlags } from "./YakPack";
import styles from "./YakPack.module.css";

/** /credits: where data comes from when its license asks for credit and the game doesn't show it. */
export default function Credits() {
  useDocumentTitle("Credits · Yak Pack");
  return (
    <div className={styles.page}>
      <PrayerFlags />
      <main className={`${styles.main} ${styles.prose}`}>
        <Link className={styles.backLink} to="/">
          ← Yak Pack
        </Link>
        <h1>Credits</h1>
        <h2>Wildcard</h2>
        {/* BirdLife's maps and AVONET are credited as their licenses ask. */}
        <p>Animals and fame: Wikipedia, Wikidata and Google Books.</p>
        <p>
          Where animals live: GBIF, and for birds BirdLife International and Handbook of the Birds of the World (2019) range maps, via
          AVONET (Tobias et al. 2022).
        </p>
      </main>
    </div>
  );
}
