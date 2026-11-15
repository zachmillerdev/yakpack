// Slice's daily mode, the Daily pie: its settings. Everything that isn't Slice-specific (days, picking,
// percentiles) is in src/lib/daily; the server side is worker/daily.ts, set up for Slice in worker/slice-daily.ts.

/** The game's name in the daily tables (the `game` column). */
export const DAILY_GAME = "slice";
/** Categories in each day's pie. (It was 10 until November 2026; migration 0004 cut the earlier pies to their first 5.) */
export const DAILY_CATEGORIES = 5;
/** The best possible score: every answer in every category. */
export const DAILY_MAX = DAILY_CATEGORIES * 100;
/** Seconds per guess. */
export const DAILY_TIMER = 30;
/** Hearts per category. */
export const DAILY_LIVES = 3;
