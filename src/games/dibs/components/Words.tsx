import { useCallback, useEffect, useState } from "react";
import { PLAYER_COLORS } from "../protocol";
import styles from "../Dibs.module.css";

export interface ChipWord {
  word: string;
  points: number;
  theme?: boolean;
  hidden?: boolean;
  /** Whose it is (vs friends): their colour, 0–7. */
  color?: number;
}

/** Words as chips, with their points. Theme words are amber, the hidden word dark; with a colour, the player's. */
export default function Words({ words, label }: { words: ChipWord[]; label?: string }) {
  return (
    <ul className={styles.chips} aria-label={label}>
      {words.map((w) => {
        const color = w.color != null && !w.hidden ? PLAYER_COLORS[w.color % PLAYER_COLORS.length] : null;
        return (
          <li
            key={w.word}
            className={`${styles.chip} ${w.hidden ? styles.hidden : w.theme && color == null ? styles.theme : ""}`}
            style={color ? { background: `${color}26`, boxShadow: `0 2px 0 ${color}66` } : undefined}
          >
            {w.hidden && "⭐ "}
            {w.word}
            <b>+{w.points}</b>
          </li>
        );
      })}
    </ul>
  );
}

/** "1:05" */
export const clock = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

/** A message that shows for a moment ("+4", "Too slow!"). */
export function useToast(): [string | null, (message: string) => void] {
  const [toast, setToast] = useState<{ message: string; at: number } | null>(null);
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 1600);
    return () => clearTimeout(id);
  }, [toast]);
  return [toast?.message ?? null, useCallback((message: string) => setToast({ message, at: Date.now() }), [])];
}
