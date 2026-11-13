import { useState, type FormEvent } from "react";
import { loadName, saveName } from "../../../lib/rooms/tickets";
import InvitePanel from "../../ballpark/components/InvitePanel";
import RecentGames from "../../ballpark/components/RecentGames";
import { CODE_PATTERN, MAX_PLAYERS, NAME_MAX_LENGTH, cleanName } from "../protocol";
import ui from "../../ballpark/components/ui.module.css";
import styles from "./Slice.module.css";

interface Props {
  /** A room to offer joining: from a ?room= link with no saved name, or after a join failed over the name. */
  invite?: string;
  message?: string | null;
  onEnterRoom: (code: string, name: string) => void;
}

/** Slice's home screen: create or join a room, and the rules. With an invite, it asks just for a name to join. */
export default function Home({ invite: invitedCode, message, onEnterRoom }: Props) {
  const [name, setName] = useState(loadName);
  const [code, setCode] = useState("");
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
          <h2 className={ui.panelTitle}>Play with friends</h2>
          <p className={ui.muted}>Up to {MAX_PLAYERS} players, or play solo.</p>
          <div className={ui.stack}>
            <div>
              <label className={ui.label} htmlFor="player-name">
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
              />
            </div>
            <div>
              <button className={`${ui.btn} ${ui.primary}`} type="button" disabled={creating} onClick={create}>
                {creating ? "Creating…" : "Create a room"}
              </button>
            </div>
            <form className={styles.join} onSubmit={join}>
              <div className={styles.joinField}>
                <label className={ui.label} htmlFor="room-code">
                  Or join with a code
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

      <section className={`${ui.panel} ${styles.homeRules}`}>
        <h2 className={ui.panelTitle}>How to play</h2>
        <ol className={styles.rules}>
          <li>
            Each category has <strong>up to 8 answers</strong>, like the 8 most populous countries. Together they're
            worth 100 points, and each one is worth its share: India alone is a third of the pie. In "Survey says"
            categories, the answers are what people picked most in a poll.
          </li>
          <li>
            Take turns naming one. A right answer scores its slice; a wrong one <strong>costs a life</strong>. Everyone
            starts each category with the same number of lives (the host picks how many).
          </li>
          <li>
            Run out of lives and you sit out the rest of the category. It ends when every answer is found or
            everyone's out.
          </li>
          <li>After the first category, whoever's behind goes first.</li>
        </ol>
      </section>

      <div className={styles.homeRecent}>
        <RecentGames gameType="slice" />
      </div>
    </div>
  );
}
