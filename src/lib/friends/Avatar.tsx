import styles from "./Avatar.module.css";
import type { FriendEntry } from "./types";

const COLORS = ["#7cb8f0", "#8fd19e", "#f3b0c3", "#d9c2f5", "#f0c674", "#9adbd6", "#f5b48a", "#a9c1f5", "#c9dd8d", "#e6a7e0"];

/** The first letter or emoji, whole: a flag or a family is several characters. (Older browsers get the first of them.) */
const initial = (name: string) => ("Segmenter" in Intl ? [...new Intl.Segmenter().segment(name)][0]?.segment : [...name][0])?.toUpperCase();

/** Someone's initial, in a colour that's always theirs. */
export function Avatar({ person }: { person: FriendEntry }) {
  const sum = [...person.id].reduce((n, c) => n + c.charCodeAt(0), 0);
  return (
    <span className={styles.avatar} style={{ background: COLORS[sum % COLORS.length] }} aria-hidden="true">
      {initial(person.name)}
    </span>
  );
}

/** The friends in a room, overlapping: the first three. */
export function Faces({ people }: { people: FriendEntry[] }) {
  return (
    <span className={styles.faces}>
      {people.slice(0, 3).map((p) => (
        <Avatar key={p.id} person={p} />
      ))}
    </span>
  );
}
