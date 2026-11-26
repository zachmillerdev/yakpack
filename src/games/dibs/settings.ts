// Dibs' settings, shared by the browser, the Worker and the data build. No imports: the build (Node) loads this file
// directly.

/** The game's name in the daily tables (the `game` column) and in `games.game_type`. */
export const GAME = "dibs";
/** The Daily: one 5×5 grid for everyone, 2 minutes. */
export const DAILY_SIZE = 5;
export const DAILY_SECONDS = 120;
/** A 3-2-1 countdown, showing the theme, before every round's clock starts. */
export const COUNTDOWN_SECONDS = 3;
/** When the clock runs out, "Time's up!" stays over the grid this long (milliseconds) before what comes next. */
export const TIME_UP_MS = 1400;
/** With friends: what the host can choose. */
export const SIZES = [5, 6] as const;
/** How words are shared out: "dibs", the first to find a word gets it; "share", everyone who finds it scores it, and
 * a word only one player found scores double (RARE_TIMES, not the hidden word: it's worth plenty already). */
export const MODES = ["dibs", "share"] as const;
export const RARE_TIMES = 2;
export const ROUND_SECONDS = [60, 120, 180] as const;
export const MAX_PLAYERS = 8;
/** The shortest word that counts. */
export const MIN_WORD = 3;
/** The grid's hidden long word is worth this much, whatever its length. */
export const HIDDEN_POINTS = 20;

/** A word's points: 1 for 3 letters, 2 for 4, 3 for 5 and so on, doubled for a theme word. The hidden word is 20. */
export function pointsFor(word: string, opts: { theme?: boolean; hidden?: boolean } = {}): number {
  if (opts.hidden) return HIDDEN_POINTS;
  return Math.max(1, word.length - 2) * (opts.theme ? 2 : 1);
}
