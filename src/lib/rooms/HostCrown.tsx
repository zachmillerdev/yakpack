// The host's mark after their name in a room's player list, on phones and the TV: a small gold crown. Drawn rather
// than an emoji, since some TV browsers have no colour emoji.
import styles from "./HostCrown.module.css";

export default function HostCrown() {
  return (
    <svg className={styles.crown} viewBox="0 0 24 18" role="img" aria-label="Host">
      <title>Host</title>
      <path d="M2 5l5 4.5L12 2l5 7.5L22 5l-2 11H4z" />
    </svg>
  );
}
