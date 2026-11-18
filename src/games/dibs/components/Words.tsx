import { useCallback, useEffect, useState } from "react";
import { PLAYER_COLORS } from "../protocol";
import styles from "../Dibs.module.css";

export interface ChipWord {
  word: string;
  points: number;
  theme?: boolean;
  hidden?: boolean;
  /** Whose it is (with friends): their colour, 0–7. */
  color?: number;
}

/**
 * Words as chips, with their points. Theme words are always highlighted in amber and the hidden word is dark; with a
 * colour (with friends), a dot in the colour of the player who found it.
 */
export default function Words({ words, label, points = true }: { words: ChipWord[]; label?: string; points?: boolean }) {
  return (
    <ul className={styles.chips} aria-label={label}>
      {words.map((w) => (
        <li key={w.word} className={`${styles.chip} ${w.hidden ? styles.hidden : w.theme ? styles.theme : ""}`}>
          {w.color != null && (
            <span className={styles.chipDot} style={{ background: PLAYER_COLORS[w.color % PLAYER_COLORS.length] }} aria-hidden="true" />
          )}
          {w.hidden && "⭐ "}
          {w.word}
          {points && <b>+{w.points}</b>}
        </li>
      ))}
    </ul>
  );
}

/** "1:05" */
export const clock = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

/** A message that shows for a moment ("+4", "Too slow!"), maybe about a word: `{word}` in the text marks where it goes. */
export interface Toast {
  text: string;
  word?: string;
  /** "theme": a theme word (or the best word), shown in gold. */
  tone?: "theme";
  at: number;
}

export function useToast(): [Toast | null, (text: string, word?: string, tone?: "theme") => void] {
  const [toast, setToast] = useState<Toast | null>(null);
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 1600);
    return () => clearTimeout(id);
  }, [toast]);
  return [toast, useCallback((text: string, word?: string, tone?: "theme") => setToast({ text, word, tone, at: Date.now() }), [])];
}
