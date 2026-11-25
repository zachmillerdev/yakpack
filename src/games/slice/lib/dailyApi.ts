// Slice's daily pies, through the shared daily API (src/lib/daily/api.ts).
import { dailyApi, type DailyInfo } from "../../../lib/daily/api";
import { DAILY_CATEGORIES, DAILY_LIVES, DAILY_MAX, DAILY_TIMER } from "../dailySettings";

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
  past: { label: "Old pies", path: "/slice/old-pies" },
  evenCards: true,
  intro: [
    ["🥧", "Name the biggest answers in each category. Bigger slices score more."],
    ["⏱️", `${DAILY_TIMER} seconds a guess. A miss costs a heart, and you get ${DAILY_LIVES} a category.`],
    ["📅", `${DAILY_CATEGORIES} categories, the same for everyone.`],
  ],
};

export const { fetchToday, fetchLeftovers, fetchResults, shareResults } = dailyApi(SLICE_DAILY_INFO);
