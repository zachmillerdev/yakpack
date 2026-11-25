// Your own row in a lobby's player list: your name with an Edit button, which turns the row into a name field. While
// you still have the name the room gave you ("Shy Yak", src/lib/rooms/names.ts), Edit stands out, to nudge you.
import { useState, type FormEvent, type ReactNode } from "react";
import { NAME_MAX_LENGTH, cleanName } from "../../games/ballpark/protocol";
import ui from "../../games/ballpark/components/ui.module.css";
import { isDefaultName } from "./names";
import { saveName } from "./tickets";
import styles from "./YourName.module.css";

interface Props {
  name: string;
  /** The row's tags (Host, You), after the name. */
  tags: ReactNode;
  /** The game's class for a player's name in its list. */
  nameClass?: string;
  /** Everyone else's names: yours can't be one of them. */
  others: string[];
  /** Send the new name to the room (a "rename" message). It's also remembered for the next room. */
  onRename: (name: string) => void;
}

export default function YourName({ name, tags, nameClass, others, onRename }: Props) {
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
        <button
          className={`${styles.edit} ${given ? styles.nudge : ""}`}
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
          Edit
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
