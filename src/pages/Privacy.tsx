import { Link } from "react-router";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { PrayerFlags } from "./PrayerFlags";
import styles from "./YakPack.module.css";

/** /privacy: what Yak Pack keeps about you, in plain words. Google's sign-in setup links here. */
export default function Privacy() {
  useDocumentTitle("Privacy · Yak Pack");
  return (
    <div className={styles.page}>
      <PrayerFlags />
      <main className={`${styles.main} ${styles.prose}`}>
        <Link className={styles.backLink} to="/">
          ← Yak Pack
        </Link>
        <h1>Privacy</h1>
        <p>Yak Pack keeps as little as it can, and never sells or shares it.</p>
        <h2>Guests</h2>
        <p>A cookie remembers your browser, so your games, scores and Daily streak are there next time.</p>
        <h2>Signing in with Google</h2>
        <p>Optional. Google shares only your name, email and account ID, used to keep your games across devices.</p>
        <p>
          Delete your account any time from its menu on the home page. Games you played with friends stay on their results pages, under the
          name you typed.
        </p>
        <h2>Friends</h2>
        <p>
          Friends see the name you play under, and which game you're in with others so they can join. You can turn that off on the{" "}
          <Link to="/friends">Friends page</Link>. They never see your Google name or email.
        </p>
        <h2>When something breaks</h2>
        <p>The error, the page and your browser's type are logged for a week, so it can be fixed. It isn't linked to your account.</p>
        <h2>Everything else</h2>
        <p>No ads or tracking. Think Twice answers are graded by Claude and not kept.</p>
      </main>
    </div>
  );
}
