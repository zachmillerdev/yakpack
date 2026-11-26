import { useState, type FormEvent } from "react";
import { loadLeftRoom, loadName, saveName } from "../../../lib/rooms/tickets";
import { CODE_PATTERN, NAME_MAX_LENGTH, cleanName } from "../protocol";
import { MAX_PLAYERS } from "../settings";
import ui from "../../ballpark/components/ui.module.css";
import styles from "../Betcha.module.css";

interface Props {
  message?: string | null;
  onEnterRoom: (code: string, name: string) => void;
}

/** The home screen's Play with friends card: your name, then create a room or join one with its code (like Dibs and Slice). */
export default function FriendsCard({ message, onEnterRoom }: Props) {
  const [name, setName] = useState(loadName);
  // The room you just left mid-game, ready to rejoin with one tap on Join.
  const [code, setCode] = useState(() => loadLeftRoom("betcha:left"));
  const [error, setError] = useState<string | null>(message ?? null);
  const [creating, setCreating] = useState(false);

  // No name is fine: the room gives you one ("Shy Yak"), which you can change in the lobby.
  const needName = (): string => {
    const n = cleanName(name);
    if (n) saveName(n);
    return n;
  };

  const create = async () => {
    const n = needName();
    setCreating(true);
    setError(null);
    try {
      const res = await fetch("/api/betcha/rooms", { method: "POST" });
      if (res.status === 429) throw new Error("You've created several rooms in the last minute. Wait a moment and try again.");
      if (!res.ok) throw new Error("Couldn't create a room right now. Try again in a moment.");
      const { code: newCode } = (await res.json()) as { code: string };
      onEnterRoom(newCode, n);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't create a room right now.");
      setCreating(false);
    }
  };

  const join = (e: FormEvent) => {
    e.preventDefault();
    const n = needName();
    const c = code.trim().toUpperCase();
    if (!CODE_PATTERN.test(c)) {
      setError("Room codes are 4 letters, like KQTR.");
      return;
    }
    onEnterRoom(c, n);
  };

  return (
    <section className={ui.panel}>
      <h2 className={styles.cardTitle}>Play with friends</h2>
      <p className={ui.muted}>Bid on how many you can name, then prove it. 2 to {MAX_PLAYERS} players.</p>
      <div className={styles.stack}>
        <div>
          <label className={ui.label} htmlFor="betcha-name">
            Your name
          </label>
          <input
            id="betcha-name"
            className={`${ui.input} ${styles.full}`}
            maxLength={NAME_MAX_LENGTH}
            autoComplete="nickname"
            placeholder="e.g. Alex"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setError(null);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !creating) void create();
            }}
          />
        </div>
        <div>
          <button className={`${ui.btn} ${ui.primary}`} type="button" disabled={creating} onClick={create}>
            {creating ? "Creating…" : "Create a room"}
          </button>
        </div>
        <p className={ui.or} aria-hidden="true">
          or
        </p>
        <form className={styles.join} onSubmit={join}>
          <div className={styles.joinField}>
            <label className={ui.label} htmlFor="betcha-code">
              Join with a code
            </label>
            <input
              id="betcha-code"
              className={`${ui.input} ${styles.full}`}
              maxLength={4}
              autoComplete="off"
              autoCapitalize="characters"
              placeholder="ABCD"
              value={code}
              onChange={(e) => {
                setCode(e.target.value.toUpperCase());
                setError(null);
              }}
            />
          </div>
          <button className={ui.btn} type="submit">
            Join
          </button>
        </form>
        {error && (
          <p className={ui.error} role="alert">
            {error}
          </p>
        )}
      </div>
    </section>
  );
}
