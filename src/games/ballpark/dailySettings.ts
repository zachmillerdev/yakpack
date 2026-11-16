// Ballpark's daily mode, the Daily: its settings. Everything that isn't Ballpark-specific (days, picking,
// percentiles) is in src/lib/daily; the server side is worker/daily.ts, set up for Ballpark in
// worker/ballpark-daily.ts, and the game itself runs in a one-player BallparkRoom.

/** The game's name in the daily tables (the `game` column). */
export const DAILY_GAME = "ballpark";
/** Questions in each day's Daily. */
export const DAILY_QUESTIONS = 10;
/** Seconds per question. */
export const DAILY_TIMER = 30;
/** The best possible score: 100 for every question. */
export const DAILY_MAX = DAILY_QUESTIONS * 100;
