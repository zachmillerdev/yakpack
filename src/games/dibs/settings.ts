// Dibs' settings, shared by the browser, the Worker and the data build. No imports: the build (Node) loads this file
// directly.

/** The game's name in the daily tables (the `game` column) and in `games.game_type`. */
export const GAME = "dibs";
/** The Daily: one 5×5 grid for everyone, 2 minutes. */
export const DAILY_SIZE = 5;
export const DAILY_SECONDS = 120;
/** Vs friends: what the host can choose. */
export const SIZES = [5, 6] as const;
export const ROUND_SECONDS = [60, 120, 180] as const;
export const MAX_PLAYERS = 8;
/** The shortest word that counts. */
export const MIN_WORD = 3;
/** Finding the grid's hidden long word is worth this much on top of its own points. */
export const HIDDEN_BONUS = 20;

/** A word's points: by length, doubled for a theme word, plus the bonus for the hidden word. */
export function pointsFor(word: string, opts: { theme?: boolean; hidden?: boolean } = {}): number {
  const n = word.length;
  const base = n <= 4 ? 1 : n === 5 ? 2 : n === 6 ? 3 : 5;
  return base * (opts.theme ? 2 : 1) + (opts.hidden ? HIDDEN_BONUS : 0);
}
