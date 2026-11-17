import { useState, type FormEvent } from "react";
import { loadLeftRoom, loadName, saveName } from "../../../lib/rooms/tickets";
import { CODE_PATTERN, NAME_MAX_LENGTH, cleanName } from "../protocol";
import { MAX_PLAYERS } from "../settings";
import ui from "../../ballpark/components/ui.module.css";
import styles from "../Dibs.module.css";

interface Props {
  /** A room to join from a ?room= link, or after a join failed over the name. */
  invite?: string;
  message?: string | null;
  onEnterRoom: (code: string, name: string) => void;
}

/** The home screen's Vs friends card: your name, then create a room or join one with its code. */
export default function FriendsCard({ invite, message, onEnterRoom }: Props) {
  const [name, setName] = useState(loadName);
  const [code, setCode] = useState(() => invite ?? loadLeftRoom("dibs:left"));
  const [joining, setJoining] = useState(!!code);
  const [error, setError] = useState<string | null>(message ?? null);
  const [creating, setCreating] = useState(false);

  const needName = (): string | null => {
    const n = cleanName(name);
    if (!n) {
      setError("Enter a name so your friends know who you are.");
      return null;
    }
    saveName(n);
    return n;
  };

  const create = async () => {
    const n = needName();
    if (!n) return;
    setCreating(true);
    setError(null);
    try {
      const res = await fetch("/api/dibs/rooms", { method: "POST" });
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
    if (!n) return;
    const c = code.trim().toUpperCase();
    if (!CODE_PATTERN.test(c)) {
      setError("Room codes are 4 letters, like KQTR.");
      return;
    }
    onEnterRoom(c, n);
  };

  return (
    <section className={ui.panel}>
      <h2 className={styles.cardTitle}>{invite ? `Join room ${invite}` : "Vs friends"}</h2>
      <p className={ui.muted}>Call dibs on words before anyone else. Up to {MAX_PLAYERS} players.</p>
      <form className={styles.stack} onSubmit={join}>
        <label className={ui.srOnly} htmlFor="dibs-name">
          Your name
        </label>
        <input
          id="dibs-name"
          className={`${ui.input} ${styles.full}`}
          maxLength={NAME_MAX_LENGTH}
          autoComplete="nickname"
          placeholder="Your name"
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            setError(null);
          }}
        />
        {!invite && (
          <button className={`${ui.btn} ${ui.primary}`} type="button" disabled={creating} onClick={create}>
            {creating ? "Creating…" : "Create a room"}
          </button>
        )}
        {joining ? (
          <div className={styles.join}>
            <label className={ui.srOnly} htmlFor="dibs-code">
              Room code
            </label>
            <input
              id="dibs-code"
              className={ui.input}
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
            <button className={`${ui.btn} ${invite ? ui.primary : ""}`} type="submit">
              Join
            </button>
          </div>
        ) : (
          <button className={ui.btn} type="button" onClick={() => setJoining(true)}>
            Join with a code
          </button>
        )}
        {error && (
          <p className={ui.error} role="alert">
            {error}
          </p>
        )}
      </form>
    </section>
  );
}
