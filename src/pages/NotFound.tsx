import { Link } from "react-router";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { PrayerFlags } from "./YakPack";
import Yak from "./Yak";
import styles from "./YakPack.module.css";

export default function NotFound() {
  useDocumentTitle("Page not found · Zach Miller");
  return (
    <div className={styles.page}>
      <PrayerFlags />
      <main className={styles.notFound}>
        <Yak className={styles.yak} />
        <h1>This yak wandered off</h1>
        <p>There's no page at this address.</p>
        <p>
          <Link to="/">Go to the homepage</Link> or <Link to="/games">play a game</Link>.
        </p>
      </main>
    </div>
  );
}
