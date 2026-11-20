import { useState, type FormEvent } from "react";
import DailyCard from "./DailyCard";
import InvitePanel from "./InvitePanel";
import RecentGames from "./RecentGames";
import { CODE_PATTERN, MAX_PLAYERS, NAME_MAX_LENGTH, ROUND_OPTIONS, cleanName, type RoundCount } from "../protocol";
import { loadName, saveName } from "../lib/storage";
import { loadLeftRoom } from "../../../lib/rooms/tickets";
import ui from "./ui.module.css";
import styles from "./Home.module.css";

interface Props {
  /** A room to offer joining: from a ?room= link with no saved name, or after a join failed over the name. */
  invite?: string;
  message?: string | null;
  onEnterRoom: (code: string, name: string) => void;
}

export default function Home({ invite: invitedCode, message, onEnterRoom }: Props) {
  const [name, setName] = useState(loadName);
  // The room you just left mid-game, ready to rejoin with one tap on Join.
  const [code, setCode] = useState(() => loadLeftRoom("ballpark:left"));
  const [invite, setInvite] = useState(invitedCode);
  const [error, setError] = useState<string | null>(message ?? null);
  const [creating, setCreating] = useState(false);

  const needName = (): string | null => {
    const n = cleanName(name);
    if (!n) {
      setError("Enter a name so other players know who you are.");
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
      const res = await fetch("/api/ballpark/rooms", { method: "POST" });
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
    <div className={styles.grid}>
      <div className={styles.daily}>
        <DailyCard />
      </div>
      {invite ? (
        <InvitePanel
          code={invite}
          message={message}
          className={styles.play}
          onJoin={(n) => onEnterRoom(invite, n)}
          onDecline={() => {
            setInvite(undefined);
            setError(null);
          }}
        />
      ) : (
        <section className={`${ui.panel} ${styles.play}`}>
          <h2 className={ui.panelTitle}>Start a game</h2>
          <p className={ui.muted}>Play alone, or invite up to {MAX_PLAYERS - 1} friends.</p>
          <div className={ui.stack}>
            <div>
              <label className={`${ui.label} ${styles.plainLabel}`} htmlFor="player-name">
                Your name
              </label>
              <input
                id="player-name"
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
                <label className={`${ui.label} ${styles.plainLabel}`} htmlFor="room-code">
                  Join with a code
                </label>
                <input
                  id="room-code"
                  className={`${ui.input} ${ui.code} ${styles.full}`}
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
      )}
      <div className={styles.recent}>
        <RecentGames />
      </div>
    </div>
  );
}

export function RoundPicker({ value, onChange, disabled }: { value: RoundCount; onChange: (r: RoundCount) => void; disabled?: boolean }) {
  return (
    <div className={ui.seg} role="group" aria-label="Number of questions">
      {ROUND_OPTIONS.map((r) => (
        <button key={r} type="button" aria-pressed={value === r} disabled={disabled} onClick={() => onChange(r)}>
          {r}
        </button>
      ))}
    </div>
  );
}
