import { useState, type FormEvent } from "react";
import { loadLeftRoom, loadName, saveName } from "../../../lib/rooms/tickets";
import { CODE_PATTERN, NAME_MAX_LENGTH, cleanName } from "../protocol";
import { MAX_PLAYERS } from "../settings";
import InvitePanel from "../../ballpark/components/InvitePanel";
import ui from "../../ballpark/components/ui.module.css";
import styles from "../Offside.module.css";

interface Props {
  /** A room to offer joining: from a ?room= link with no saved name, or after a join failed over the name. */
  invite?: string;
  message?: string | null;
  onEnterRoom: (code: string, name: string) => void;
}

/** The home screen's Play with friends card: your name, then create a room or join one with its code (like Dibs and Slice). With an invite, just a name to join. */
export default function FriendsCard({ invite: invitedCode, message, onEnterRoom }: Props) {
  const [name, setName] = useState(loadName);
  // The room you just left mid-game, ready to rejoin with one tap on Join.
  const [code, setCode] = useState(() => loadLeftRoom("offside:left"));
  const [invite, setInvite] = useState(invitedCode);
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
      const res = await fetch("/api/offside/rooms", { method: "POST" });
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

  if (invite) {
    return (
      <InvitePanel
        code={invite}
        message={message}
        onJoin={(n) => onEnterRoom(invite, n)}
        onDecline={() => {
          setInvite(undefined);
          setError(null);
        }}
      />
    );
  }

  return (
    <section className={ui.panel}>
      <h2 className={styles.cardTitle}>Play with friends</h2>
      <p className={ui.muted}>Pick a player each question. Up to {MAX_PLAYERS} players.</p>
      <div className={styles.stack}>
        <div>
          <label className={ui.label} htmlFor="offside-name">
            Your name
          </label>
          <input
            id="offside-name"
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
            <label className={ui.label} htmlFor="offside-code">
              Join with a code
            </label>
            <input
              id="offside-code"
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
