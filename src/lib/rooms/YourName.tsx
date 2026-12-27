// Your own row in a lobby's player list: your name with a pencil button, which turns the row into a name field. While
// you still have the name the room gave you ("Shy Yak", src/lib/rooms/names.ts), the pencil stands out, to nudge you.
import { useState, type FormEvent, type ReactNode } from "react";
import { NAME_MAX_LENGTH, cleanName } from "./protocol";
import ui from "../ui/ui.module.css";
import { isDefaultName } from "./names";
import { saveName } from "./tickets";
import styles from "./YourName.module.css";

interface Props {
  name: string;
  /** What follows your name: the host's crown, if you're the host. (The row's tint and the pencil say it's you.) */
  tags: ReactNode;
  /** What comes before the pencil: whether you're ready. */
  mark?: ReactNode;
  /** The game's class for a player's name in its list. */
  nameClass?: string;
  /** Everyone else's names: yours can't be one of them. */
  others: string[];
  /** Send the new name to the room (a "rename" message). It's also remembered for the next room. */
  onRename: (name: string) => void;
}

export default function YourName({ name, tags, mark, nameClass, others, onRename }: Props) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const given = isDefaultName(name);

  if (!editing) {
    return (
      <>
        <span className={nameClass}>
          {name}
          {tags}
        </span>
        {mark}
        <button
          className={`${ui.btn} ${styles.icon} ${given ? styles.nudge : ""}`}
          type="button"
          aria-label="Change your name"
          onClick={() => {
            // The room's name is cleared for you to type over; your own is there to tweak.
            setDraft(given ? "" : name);
            setError(null);
            setEditing(true);
          }}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 20l1-4L16 5a2.1 2.1 0 013 3L8 19z" />
            <path d="M14 7l3 3" />
          </svg>
        </button>
      </>
    );
  }

  const save = (e: FormEvent) => {
    e.preventDefault();
    const n = cleanName(draft);
    if (!n || n === name) {
      setEditing(false);
      return;
    }
    if (others.some((o) => o.toLowerCase() === n.toLowerCase())) {
      setError("Someone here already has that name.");
      return;
    }
    saveName(n);
    onRename(n);
    setEditing(false);
  };

  return (
    <form className={styles.form} onSubmit={save}>
      <input
        className={ui.input}
        aria-label="Your name"
        maxLength={NAME_MAX_LENGTH}
        autoComplete="nickname"
        placeholder="Your name"
        autoFocus
        value={draft}
        onChange={(e) => {
          setDraft(e.target.value);
          setError(null);
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") setEditing(false);
        }}
      />
      <button className={`${ui.btn} ${ui.primary}`} type="submit">
        Save
      </button>
      {error && (
        <p className={ui.error} role="alert">
          {error}
        </p>
      )}
    </form>
  );
}

/** The host's button on everyone else's row: an ✗ that removes them from the room. It matches your row's pencil. */
export function RemovePlayer({ name, onRemove }: { name: string; onRemove: () => void }) {
  return (
    <button className={`${ui.btn} ${styles.icon} ${styles.remove}`} type="button" aria-label={`Remove ${name}`} onClick={onRemove}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M6 6l12 12M18 6L6 18" />
      </svg>
    </button>
  );
}
