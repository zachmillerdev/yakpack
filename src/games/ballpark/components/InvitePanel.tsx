import { useState, type FormEvent } from "react";
import { loadName, saveName } from "../../../lib/rooms/tickets";
import { NAME_MAX_LENGTH, cleanName } from "../protocol";
import ui from "./ui.module.css";

interface Props {
  /** The room the link points to. */
  code: string;
  /** Why the last try didn't work (a name that's taken, say). */
  message?: string | null;
  className?: string;
  onJoin: (name: string) => void;
  /** "Create your own room instead": go back to the normal home screen. */
  onDecline: () => void;
}

/**
 * Shown instead of "Play with friends" when someone opens a room link and has no saved name (or their saved name is
 * taken in that room): just a name box and a Join button. Shared by every game with rooms.
 */
export default function InvitePanel({ code, message, className = "", onJoin, onDecline }: Props) {
  const [name, setName] = useState(loadName);
  const [error, setError] = useState<string | null>(message ?? null);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const n = cleanName(name);
    if (!n) {
      setError("Enter a name so other players know who you are.");
      return;
    }
    saveName(n);
    onJoin(n);
  };

  return (
    <section className={`${ui.panel} ${className}`}>
      <h2 className={ui.panelTitle}>
        Join room <span className={ui.code}>{code}</span>
      </h2>
      <p className={ui.muted}>You've been invited to a game. Enter your name to join.</p>
      <form className={ui.stack} onSubmit={submit}>
        <div>
          <label className={ui.label} htmlFor="invite-name">
            Your name
          </label>
          <input
            id="invite-name"
            className={ui.input}
            style={{ width: "100%" }}
            maxLength={NAME_MAX_LENGTH}
            autoComplete="nickname"
            autoFocus
            placeholder="e.g. Zach"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setError(null);
            }}
          />
        </div>
        {error && (
          <p className={ui.error} role="alert">
            {error}
          </p>
        )}
        <div className={ui.row}>
          <button className={`${ui.btn} ${ui.primary}`} type="submit">
            Join room
          </button>
          <button className={ui.btn} type="button" onClick={onDecline}>
            Create your own room instead
          </button>
        </div>
      </form>
    </section>
  );
}
