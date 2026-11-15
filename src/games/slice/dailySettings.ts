// Slice's daily mode, the Daily pie: its settings. Everything that isn't Slice-specific (days, picking,
// percentiles) is in src/lib/daily; the server side is worker/daily.ts, set up for Slice in worker/slice-daily.ts.

/** The game's name in the daily tables (the `game` column). */
export const DAILY_GAME = "slice";
/** Categories in each day's pie. */
export const DAILY_CATEGORIES = 10;
/** Seconds per guess. */
export const DAILY_TIMER = 30;
/** Hearts per category. */
export const DAILY_LIVES = 3;
