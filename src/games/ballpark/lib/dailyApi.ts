// Ballpark's Daily lineup, through the shared daily API (src/lib/daily/api.ts).
import { dailyApi, type DailyInfo } from "../../../lib/daily/api";
import { atBat } from "../atBat";
import { DAILY_QUESTIONS, DAILY_TIMER, QUESTION_MAX } from "../dailySettings";

/** "Daily lineup #142" */
export function dailyName(number: number): string {
  return `Daily lineup #${number}`;
}

export const BALLPARK_DAILY_INFO: DailyInfo = {
  slug: "ballpark",
  gameName: "Ballpark",
  name: dailyName,
  // Days before the switch to 5 had 10 questions: their results are scored out of their own count (dayMax).
  max: DAILY_QUESTIONS * QUESTION_MAX,
  itemMax: QUESTION_MAX,
  noun: "lineup",
  itemWord: "question",
  past: { label: "Past lineups", path: "/ballpark/past-lineups" },
  evenCards: false,
  // Each question as its at-bat: "HR · 2B · K · 1B · 3B".
  shareItems: (scores) => scores.map((s) => atBat(0, s)).join(" · "),
  intro: [
    ["🔢", "Every answer is a number. Guess as close as you can."],
    ["⚾", `The closer you get, the more you score, up to ${QUESTION_MAX}.`],
    ["⏱️", `${DAILY_QUESTIONS} questions, ${DAILY_TIMER} seconds each.`],
  ],
};

export const { fetchToday, fetchLeftovers, fetchResults, shareResults } = dailyApi(BALLPARK_DAILY_INFO);
