// Ballpark's Daily, through the shared daily API (src/lib/daily/api.ts).
import { dailyApi, type DailyInfo } from "../../../lib/daily/api";
import { DAILY_MAX } from "../dailySettings";

/** "Daily #142" */
export function dailyName(number: number): string {
  return `Daily #${number}`;
}

export const BALLPARK_DAILY_INFO: DailyInfo = {
  slug: "ballpark",
  gameName: "Ballpark",
  name: dailyName,
  max: DAILY_MAX,
  itemMax: 100,
  noun: "Daily",
  itemWord: "question",
  past: { label: "Past dailies", path: "/games/ballpark/past-dailies" },
  evenCards: false,
};

export const { fetchToday, fetchLeftovers, fetchResults, shareResults } = dailyApi(BALLPARK_DAILY_INFO);
