// Slice's daily pies, through the shared daily API (src/lib/daily/api.ts).
import { dailyApi, type DailyInfo } from "../../../lib/daily/api";
import { DAILY_MAX } from "../dailySettings";

/** "Daily pie #142" */
export function pieName(number: number): string {
  return `Daily pie #${number}`;
}

export const SLICE_DAILY_INFO: DailyInfo = {
  slug: "slice",
  gameName: "Slice",
  name: pieName,
  max: DAILY_MAX,
  itemMax: 100,
  noun: "pie",
  itemWord: "category",
  past: { label: "Old pies", path: "/games/slice/old-pies" },
  evenCards: true,
};

export const { fetchToday, fetchLeftovers, fetchResults, shareResults } = dailyApi(SLICE_DAILY_INFO);
