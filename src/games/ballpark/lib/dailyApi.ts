// Ballpark's Daily lineup, through the shared daily API (src/lib/daily/api.ts).
import { dailyApi, type DailyInfo } from "../../../lib/daily/api";
import { DAILY_MAX } from "../dailySettings";

/** "Daily lineup #142" */
export function dailyName(number: number): string {
  return `Daily lineup #${number}`;
}

export const BALLPARK_DAILY_INFO: DailyInfo = {
  slug: "ballpark",
  gameName: "Ballpark",
  name: dailyName,
  max: DAILY_MAX,
  itemMax: 100,
  noun: "lineup",
  itemWord: "question",
  past: { label: "Past lineups", path: "/ballpark/past-lineups" },
  evenCards: false,
};

export const { fetchToday, fetchLeftovers, fetchResults, shareResults } = dailyApi(BALLPARK_DAILY_INFO);
