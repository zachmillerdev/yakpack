import { useState, type FormEvent } from "react";
import { Link } from "react-router";
import { QUESTION_COUNT } from "../questions";
import { CODE_PATTERN, MAX_PLAYERS, NAME_MAX_LENGTH, ROUND_OPTIONS, cleanName, type RoundCount } from "../protocol";
import { loadBest, loadName, saveName } from "../lib/storage";
import ui from "./ui.module.css";
import styles from "./Home.module.css";

interface Props {
  initialCode?: string;
  message?: string | null;
  onPractice: (rounds: RoundCount) => void;
  onEnterRoom: (code: string, name: string) => void;
}

export default function Home({ initialCode = "", message, onPractice, onEnterRoom }: Props) {
  const [rounds, setRounds] = useState<RoundCount>(10);
  const [name, setName] = useState(loadName);
  const [code, setCode] = useState(initialCode);
  const [error, setError] = useState<string | null>(message ?? null);
  const [creating, setCreating] = useState(false);
  const best = loadBest(rounds);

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
      <section className={ui.panel}>
        <h2 className={ui.panelTitle}>Practice</h2>
        <p className={ui.muted}>
          Just you. {QUESTION_COUNT} questions in the pool, a random set each game. Score up to 100 per question for
          getting in the ballpark.
        </p>
        <div className={ui.stack}>
          <div>
            <span className={ui.label}>Questions</span>
            <RoundPicker value={rounds} onChange={setRounds} />
          </div>
          {best != null && (
            <p className={styles.best}>
              Your best for {rounds} questions: <span className={ui.digits}>{best}</span> average
            </p>
          )}
          <div>
            <button className={`${ui.btn} ${ui.primary}`} type="button" onClick={() => onPractice(rounds)}>
              Start practice
            </button>
          </div>
        </div>
      </section>

      <section className={ui.panel}>
        <h2 className={ui.panelTitle}>Play with friends</h2>
        <p className={ui.muted}>
          Up to {MAX_PLAYERS} players. Create a room and share its code, or join one.{" "}
          <Link to="/games/ballpark/history">Your past games →</Link>
        </p>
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
    </div>
  );
}

export function RoundPicker({
  value,
  onChange,
  disabled,
}: {
  value: RoundCount;
  onChange: (r: RoundCount) => void;
  disabled?: boolean;
}) {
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
