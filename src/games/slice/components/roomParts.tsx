// Pieces more than one of a room's screens use (some of them the TV's too).
import type { ReactNode } from "react";
import { PLAYER_COLORS, type PublicPlayer, type TurnLogEntry } from "../protocol";
import { useRoom } from "../lib/useRoom";
import ui from "../../../lib/ui/ui.module.css";
import styles from "./Slice.module.css";

export type Send = ReturnType<typeof useRoom>["send"];
export type Pending = ReturnType<typeof useRoom>["pending"];

/** Phones only: the screen's main button, kept at the bottom of the screen (see ui.module.css .actionBar). */
export function ActionBar({ children }: { children: ReactNode }) {
  return <div className={ui.actionBar}>{children}</div>;
}

export const dot = (p: PublicPlayer | undefined) => (
  <span className={styles.dot} style={{ background: p ? PLAYER_COLORS[p.color % PLAYER_COLORS.length] : undefined }} aria-hidden="true" />
);

export function describe(entry: TurnLogEntry, name: string | null): ReactNode {
  // With a name, "Ann: India +33"; playing alone, just "India +33".
  const who = name ? <strong>{name}</strong> : null;
  const what = (text: string) =>
    who ? (
      <>
        {who}: {text}
      </>
    ) : (
      <strong>{text}</strong>
    );
  if (entry.result === "right") {
    return (
      <>
        {what(entry.label)} <span className={styles.plus}>+{entry.points}</span>
      </>
    );
  }
  const lifeLost = <span className={styles.lifeLost}>−1♥</span>;
  if (entry.result === "wrong") {
    return (
      <>
        {what(entry.label)} <span className={styles.cross}>✗</span> {lifeLost}
      </>
    );
  }
  return (
    <>
      {what(who ? "time's up" : "Time's up")} {lifeLost}
    </>
  );
}

/** This category's wrong guesses, oldest first, each once (two players can miss with the same thing). */
export function wrongGuesses(log: TurnLogEntry[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const e of log) {
    const key = e.label.trim().toLowerCase();
    if (e.result !== "wrong" || !key || seen.has(key)) continue;
    seen.add(key);
    out.push(e.label.trim());
  }
  return out;
}
