import { useState, type FormEvent } from "react";
import { loadLeftRoom, loadName, saveName } from "../../../lib/rooms/tickets";
import InvitePanel from "../../ballpark/components/InvitePanel";
import RecentGames from "../../ballpark/components/RecentGames";
import TodaysPie from "./TodaysPie";
import { CODE_PATTERN, MAX_PLAYERS, NAME_MAX_LENGTH, cleanName } from "../protocol";
import ui from "../../ballpark/components/ui.module.css";
import styles from "./Slice.module.css";

interface Props {
  /** A room to offer joining: from a ?room= link with no saved name, or after a join failed over the name. */
  invite?: string;
  message?: string | null;
  onEnterRoom: (code: string, name: string) => void;
}

/** Slice's home screen: the Daily pie, then create or join a room. With an invite, it asks just for a name to join. */
export default function Home({ invite: invitedCode, message, onEnterRoom }: Props) {
  const [name, setName] = useState(loadName);
  // The room you just left mid-game, ready to rejoin with one tap on Join.
  const [code, setCode] = useState(() => loadLeftRoom("slice:left"));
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
      const res = await fetch("/api/slice/rooms", { method: "POST" });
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
    <div className={styles.homeGrid}>
      <TodaysPie className={styles.homeDaily} />
      {invite ? (
        <InvitePanel
          code={invite}
          message={message}
          className={styles.homePlay}
          onJoin={(n) => onEnterRoom(invite, n)}
          onDecline={() => {
            setInvite(undefined);
            setError(null);
          }}
        />
      ) : (
        <section className={`${ui.panel} ${styles.homePlay}`}>
          <h2 className={`${ui.panelTitle} ${styles.plainTitle}`}>Start a game</h2>
          <p className={ui.muted}>Play alone, or invite up to {MAX_PLAYERS - 1} friends.</p>
          <div className={styles.ways}>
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
                  placeholder="e.g. Zach"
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
                <button className={`${ui.btn} ${ui.primary} ${styles.createBtn}`} type="button" disabled={creating} onClick={create}>
                  {creating ? "Creating…" : "Create a room"}
                </button>
              </div>
            </div>
            <p className={styles.or} aria-hidden="true">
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
          </div>
          {error && (
            <p className={`${ui.error} ${styles.homeError}`} role="alert">
              {error}
            </p>
          )}
        </section>
      )}

      <div className={styles.homeRecent}>
        <RecentGames gameType="slice" />
      </div>
    </div>
  );
}
