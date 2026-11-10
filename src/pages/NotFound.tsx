import { Link } from "react-router";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { PrayerFlags } from "./Landing";
import Yak from "./Yak";
import styles from "./Landing.module.css";

export default function NotFound() {
  useDocumentTitle("Page not found · The Yak Pack");
  return (
    <div className={styles.page}>
      <PrayerFlags />
      <main className={styles.notFound}>
        <Yak className={styles.yak} />
        <h1>This yak wandered off</h1>
        <p>There's no page at this address.</p>
        <Link to="/">Back to The Yak Pack</Link>
      </main>
    </div>
  );
}
