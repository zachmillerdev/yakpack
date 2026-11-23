// Ballpark's daily mode, the Daily: its settings. Everything that isn't Ballpark-specific (days, picking,
// percentiles) is in src/lib/daily; the server side is worker/daily.ts, set up for Ballpark in
// worker/ballpark-daily.ts, and the game itself runs in a one-player BallparkRoom.

/** The game's name in the daily tables (the `game` column). */
export const DAILY_GAME = "ballpark";
/** Questions in each day's Daily. */
export const DAILY_QUESTIONS = 5;
/** The first day with DAILY_QUESTIONS; days before it had 10 (and stay that way). */
export const FIVE_QUESTIONS_FROM = "2026-11-24";
/** Seconds per question. */
export const DAILY_TIMER = 30;
/** The best possible score for one question. */
export const QUESTION_MAX = 100;

/** How many questions a day's Daily has (10 before FIVE_QUESTIONS_FROM). */
export function dailyQuestions(day: string): number {
  return day < FIVE_QUESTIONS_FROM ? 10 : DAILY_QUESTIONS;
}
