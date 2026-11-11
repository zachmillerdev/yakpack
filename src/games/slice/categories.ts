// Slice categories. Each has 8 answers; an answer is worth its share of the category's total, rounded so the
// category adds up to exactly 100 points. Answers are ids from the category's pick list (lists.ts).
// Shared by the browser and the room server: keep it free of browser-only code.
import type { ListKind } from "./lists";

export const ANSWERS_PER_CATEGORY = 8;

interface CategoryData {
  id: string;
  title: string;
  /** What's being measured, for the reveal: "Population", "Area". */
  measure: string;
  list: ListKind;
  /** Biggest first. `label` is how the answer is shown; `valueText` is the number, written out. */
  answers: { id: string; label: string; value: number; valueText: string }[];
  /** Anything players should know, shown with the category. */
  note?: string;
  source: { label: string; url: string };
}

export interface Answer {
  id: string;
  label: string;
  value: number;
  valueText: string;
  points: number;
}

export interface Category extends Omit<CategoryData, "answers"> {
  answers: Answer[];
}

/**
 * Whole-number points that add up to exactly 100: round everything down, then hand the points left over to the
 * answers that lost the most by rounding. Every answer is worth at least 1.
 */
export function splitPoints(values: number[]): number[] {
  const total = values.reduce((a, b) => a + b, 0);
  const exact = values.map((v) => (v / total) * 100);
  const points = exact.map((e) => Math.max(1, Math.floor(e)));
  let left = 100 - points.reduce((a, b) => a + b, 0);
  const byRemainder = exact.map((e, i) => ({ i, r: e - Math.floor(e) })).sort((a, b) => b.r - a.r);
  for (const { i } of byRemainder) {
    if (left <= 0) break;
    points[i] += 1;
    left -= 1;
  }
  // Only possible if several tiny answers were bumped up to 1: take the excess from the biggest.
  while (left < 0) {
    const big = points.indexOf(Math.max(...points));
    points[big] -= 1;
    left += 1;
  }
  return points;
}

const DATA: CategoryData[] = [
  {
    id: "populous-countries",
    title: "Most populous countries",
    measure: "Population",
    list: "country",
    answers: [
      { id: "IND", label: "India", value: 1_463_865_525, valueText: "1.46 billion" },
      { id: "CHN", label: "China", value: 1_406_585_000, valueText: "1.41 billion" },
      { id: "USA", label: "United States", value: 341_784_857, valueText: "342 million" },
      { id: "IDN", label: "Indonesia", value: 285_721_236, valueText: "286 million" },
      { id: "PAK", label: "Pakistan", value: 255_219_554, valueText: "255 million" },
      { id: "NGA", label: "Nigeria", value: 237_527_782, valueText: "238 million" },
      { id: "BRA", label: "Brazil", value: 212_812_405, valueText: "213 million" },
      { id: "BGD", label: "Bangladesh", value: 175_686_899, valueText: "176 million" },
    ],
    source: { label: "World Bank, 2025 estimates", url: "https://data.worldbank.org/indicator/SP.POP.TOTL" },
  },
  {
    id: "biggest-countries",
    title: "Biggest countries by area",
    measure: "Total area",
    list: "country",
    answers: [
      { id: "RUS", label: "Russia", value: 17_098_242, valueText: "17.1 million km²" },
      { id: "CAN", label: "Canada", value: 9_984_670, valueText: "9.98 million km²" },
      { id: "USA", label: "United States", value: 9_833_517, valueText: "9.83 million km²" },
      { id: "CHN", label: "China", value: 9_596_960, valueText: "9.60 million km²" },
      { id: "BRA", label: "Brazil", value: 8_515_770, valueText: "8.52 million km²" },
      { id: "AUS", label: "Australia", value: 7_741_220, valueText: "7.74 million km²" },
      { id: "IND", label: "India", value: 3_287_263, valueText: "3.29 million km²" },
      { id: "ARG", label: "Argentina", value: 2_780_400, valueText: "2.78 million km²" },
    ],
    note: "Total area, land and water.",
    source: { label: "CIA World Factbook", url: "https://www.cia.gov/the-world-factbook/field/area/country-comparison/" },
  },
  {
    id: "spoken-languages",
    title: "Most-spoken languages",
    measure: "Speakers",
    list: "language",
    answers: [
      { id: "english", label: "English", value: 1500, valueText: "1.5 billion" },
      { id: "mandarin-chinese", label: "Mandarin Chinese", value: 1200, valueText: "1.2 billion" },
      { id: "hindi", label: "Hindi", value: 609, valueText: "609 million" },
      { id: "spanish", label: "Spanish", value: 558, valueText: "558 million" },
      { id: "arabic", label: "Arabic", value: 335, valueText: "335 million" },
      { id: "french", label: "French", value: 312, valueText: "312 million" },
      { id: "bengali", label: "Bengali", value: 284, valueText: "284 million" },
      { id: "portuguese", label: "Portuguese", value: 267, valueText: "267 million" },
    ],
    note: "Native and second-language speakers combined.",
    source: {
      label: "Ethnologue (2025)",
      url: "https://en.wikipedia.org/wiki/List_of_languages_by_total_number_of_speakers",
    },
  },
  {
    id: "olympic-golds",
    title: "Most Summer Olympic gold medals",
    measure: "Gold medals",
    list: "olympic",
    answers: [
      { id: "USA", label: "United States", value: 1105, valueText: "1,105" },
      { id: "URS", label: "Soviet Union", value: 395, valueText: "395" },
      { id: "CHN", label: "China", value: 303, valueText: "303" },
      { id: "GBR", label: "Great Britain", value: 298, valueText: "298" },
      { id: "FRA", label: "France", value: 239, valueText: "239" },
      { id: "ITA", label: "Italy", value: 229, valueText: "229" },
      { id: "DEU", label: "Germany", value: 213, valueText: "213" },
      { id: "JPN", label: "Japan", value: 189, valueText: "189" },
    ],
    note: "All-time, through Paris 2024. Teams that no longer exist count separately (the Soviet Union isn't Russia).",
    source: { label: "Topend Sports, all-time medal tally", url: "https://www.topendsports.com/events/summer/medal-tally/all-time-all.html" },
  },
  {
    id: "populous-states",
    title: "Most populous US states",
    measure: "Population",
    list: "state",
    answers: [
      { id: "CA", label: "California", value: 39_355_309, valueText: "39.4 million" },
      { id: "TX", label: "Texas", value: 31_709_821, valueText: "31.7 million" },
      { id: "FL", label: "Florida", value: 23_462_518, valueText: "23.5 million" },
      { id: "NY", label: "New York", value: 20_002_427, valueText: "20.0 million" },
      { id: "PA", label: "Pennsylvania", value: 13_059_432, valueText: "13.1 million" },
      { id: "IL", label: "Illinois", value: 12_719_141, valueText: "12.7 million" },
      { id: "OH", label: "Ohio", value: 11_900_510, valueText: "11.9 million" },
      { id: "GA", label: "Georgia", value: 11_302_748, valueText: "11.3 million" },
    ],
    source: {
      label: "US Census Bureau, July 2025 estimates",
      url: "https://www.census.gov/newsroom/press-releases/2026/population-growth-slows.html",
    },
  },
  {
    id: "biggest-states",
    title: "Biggest US states by area",
    measure: "Total area",
    list: "state",
    answers: [
      { id: "AK", label: "Alaska", value: 665_384, valueText: "665,384 sq mi" },
      { id: "TX", label: "Texas", value: 268_596, valueText: "268,596 sq mi" },
      { id: "CA", label: "California", value: 163_695, valueText: "163,695 sq mi" },
      { id: "MT", label: "Montana", value: 147_040, valueText: "147,040 sq mi" },
      { id: "NM", label: "New Mexico", value: 121_590, valueText: "121,590 sq mi" },
      { id: "AZ", label: "Arizona", value: 113_990, valueText: "113,990 sq mi" },
      { id: "NV", label: "Nevada", value: 110_572, valueText: "110,572 sq mi" },
      { id: "CO", label: "Colorado", value: 104_094, valueText: "104,094 sq mi" },
    ],
    note: "Total area, land and water.",
    source: { label: "US Census Bureau, state area measurements", url: "https://www.census.gov/geographies/reference-files/2010/geo/state-area.html" },
  },
  {
    id: "visited-countries",
    title: "Most-visited countries",
    measure: "International visitors, 2024",
    list: "country",
    answers: [
      { id: "FRA", label: "France", value: 100, valueText: "100 million" },
      { id: "ESP", label: "Spain", value: 94, valueText: "94 million" },
      { id: "USA", label: "United States", value: 72.4, valueText: "72.4 million" },
      { id: "ITA", label: "Italy", value: 68.5, valueText: "68.5 million" },
      { id: "TUR", label: "Turkey", value: 52.6, valueText: "52.6 million" },
      { id: "MEX", label: "Mexico", value: 45, valueText: "45 million" },
      { id: "GBR", label: "United Kingdom", value: 41.2, valueText: "41.2 million" },
      { id: "GRC", label: "Greece", value: 40.7, valueText: "40.7 million" },
    ],
    note: "International tourist arrivals in 2024. Hong Kong isn't a country, so it doesn't count.",
    source: {
      label: "Official tourism figures, via Forbes",
      url: "https://www.forbes.com.au/life/travel/the-worlds-most-visited-countries-according-to-travel-research/",
    },
  },
];

export const CATEGORIES: Category[] = DATA.map((c) => {
  const points = splitPoints(c.answers.map((a) => a.value));
  return { ...c, answers: c.answers.map((a, i) => ({ ...a, points: points[i] })) };
});

const BY_ID = new Map(CATEGORIES.map((c) => [c.id, c]));
export const getCategory = (id: string): Category | undefined => BY_ID.get(id);

/** `count` different categories in random order (fewer if there aren't that many). */
export function pickCategoryIds(count: number): string[] {
  const ids = CATEGORIES.map((c) => c.id);
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  return ids.slice(0, count);
}
