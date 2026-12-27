import { useState } from "react";
import { MAX_DISPUTE_CHARS, type DisputeGame, type Rejected } from "../disputes";
import { ensureSession } from "../session";
import styles from "./Disputes.module.css";

/** At most this many guesses, the latest. */
const MAX_SHOWN = 6;

/** Sent since the page was opened, so a guess shown again still says so. */
const sent = new Set<string>();

/**
 * At the end of a round: your guesses that didn't count, to tap any that should have. Claude checks one once a few people
 * agree (worker/disputes.ts). Nothing if every guess counted.
 */
export default function Disputes({ game, rejected, className = "" }: { game: DisputeGame; rejected: Rejected[]; className?: string }) {
  const [state, setState] = useState<Record<string, "sending" | "sent" | "failed">>({});
  const keyOf = (r: Rejected) => `${game}:${r.categoryId ?? ""}:${r.guess.trim().toLowerCase()}`;
  const byKey = new Map(rejected.filter((r) => r.guess.trim() && r.guess.length <= MAX_DISPUTE_CHARS).map((r) => [keyOf(r), r]));
  const shown = [...byKey].slice(-MAX_SHOWN);
  if (!shown.length) return null;

  const send = async (key: string, r: Rejected) => {
    setState((s) => ({ ...s, [key]: "sending" }));
    try {
      await ensureSession();
      const res = await fetch("/api/disputes", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ game, categoryId: r.categoryId, guess: r.guess.trim() }),
      });
      if (!res.ok) throw new Error(String(res.status));
      sent.add(key);
      setState((s) => ({ ...s, [key]: "sent" }));
    } catch {
      setState((s) => ({ ...s, [key]: "failed" }));
    }
  };
  const failed = shown.some(([key]) => state[key] === "failed");
  const anySent = shown.some(([key]) => sent.has(key));

  return (
    <div className={`${styles.disputes} ${className}`} role="group" aria-label="Guesses that didn't count">
      <p className={styles.ask}>Should any of these have counted?</p>
      <div className={styles.guesses}>
        {shown.map(([key, r]) => {
          const done = sent.has(key);
          return (
            <button
              key={key}
              type="button"
              className={`${styles.guess} ${done ? styles.sent : ""}`}
              aria-pressed={done}
              disabled={done || state[key] === "sending"}
              onClick={() => void send(key, r)}
            >
              {done && <span aria-hidden="true">✓ </span>}
              {r.guess.trim()}
            </button>
          );
        })}
      </div>
      <p className={`${styles.said} ${failed ? styles.failed : ""}`} aria-live="polite">
        {failed ? "Couldn't send that. Try again." : anySent ? "Thanks! We'll check it." : ""}
      </p>
    </div>
  );
}
