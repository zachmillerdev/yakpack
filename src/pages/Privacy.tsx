import { Link } from "react-router";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { PrayerFlags } from "./YakPack";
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
        <p>Yak Pack is a few small games. It keeps as little as it can, and never sells or shares anything about you.</p>

        <h2>Playing without signing in</h2>
        <p>
          Your browser gets a cookie that remembers you as a guest, so your games, Daily streak and votes show up next time. The site keeps
          your finished games (the names you played under, your guesses and scores), your Daily results, and any likes or dislikes on Slice
          categories. Some settings, like your name and whether sound is on, are kept in your browser only.
        </p>

        <h2>Signing in with Google</h2>
        <p>
          Signing in is optional. If you do, Google tells Yak Pack your account's ID, your name and your email address, and nothing else.
          They're used only to recognize you, so your games follow you to other devices, and to show who you're signed in as. Yak Pack never
          sees your Google password and can't do anything with your Google account.
        </p>

        <h2>Everything else</h2>
        <p>
          There are no ads and no tracking. Think Twice answers are sent to Anthropic's Claude to be graded, and aren't kept. The site runs
          on Cloudflare, which handles its traffic like any web host.
        </p>
        <p>
          To have your games and account deleted, sign in and ask through the contact on the sign-in screen, and everything linked to your
          account will be removed.
        </p>
      </main>
    </div>
  );
}
