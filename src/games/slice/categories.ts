// Slice categories. Each has 8 answers; an answer is worth its share of the category's total, rounded so the
// category adds up to exactly 100 points. In "least"/"smallest" categories the shares are flipped (each answer is
// weighted by 1 ÷ its value), so the smallest answer gets the biggest slice. Answers are ids from the category's pick list (lists.ts).
// Shared by the browser and the room server: keep it free of browser-only code.
import type { ListKind } from "./lists";

export const ANSWERS_PER_CATEGORY = 8;

interface CategoryData {
  id: string;
  title: string;
  /** What's being measured, for the reveal: "Population", "Area". */
  measure: string;
  list: ListKind;
  /** "least" for categories like smallest or least populous: smaller values get bigger slices. */
  order?: "most" | "least";
  /** Biggest slice first. `label` is how the answer is shown; `valueText` is the number, written out. */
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
    note: "All-time, through Paris 2024.",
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
    note: "International tourist arrivals in 2024.",
    source: {
      label: "Official tourism figures, via Forbes",
      url: "https://www.forbes.com.au/life/travel/the-worlds-most-visited-countries-according-to-travel-research/",
    },
  },
  {
    id: "least-populous-countries",
    title: "Least populous countries",
    measure: "Population",
    list: "country",
    order: "least",
    answers: [
      { id: "VAT", label: "Vatican City", value: 1000, valueText: "about 1,000" },
      { id: "TUV", label: "Tuvalu", value: 9492, valueText: "9,492" },
      { id: "NRU", label: "Nauru", value: 12025, valueText: "12,025" },
      { id: "PLW", label: "Palau", value: 17663, valueText: "17,663" },
      { id: "SMR", label: "San Marino", value: 34109, valueText: "34,109" },
      { id: "MHL", label: "Marshall Islands", value: 36282, valueText: "36,282" },
      { id: "MCO", label: "Monaco", value: 38341, valueText: "38,341" },
      { id: "LIE", label: "Liechtenstein", value: 41024, valueText: "41,024" },
    ],
    note: "The smaller the population, the bigger the slice.",
    source: { label: "World Bank, 2025 estimates (Vatican City: UN data)", url: "https://data.worldbank.org/indicator/SP.POP.TOTL" },
  },
  {
    id: "smallest-countries",
    title: "Smallest countries by area",
    measure: "Total area",
    list: "country",
    order: "least",
    answers: [
      { id: "VAT", label: "Vatican City", value: 0.44, valueText: "0.44 km²" },
      { id: "MCO", label: "Monaco", value: 2, valueText: "2 km²" },
      { id: "NRU", label: "Nauru", value: 21, valueText: "21 km²" },
      { id: "TUV", label: "Tuvalu", value: 26, valueText: "26 km²" },
      { id: "SMR", label: "San Marino", value: 61, valueText: "61 km²" },
      { id: "LIE", label: "Liechtenstein", value: 160, valueText: "160 km²" },
      { id: "MHL", label: "Marshall Islands", value: 181, valueText: "181 km²" },
      { id: "KNA", label: "Saint Kitts and Nevis", value: 261, valueText: "261 km²" },
    ],
    note: "The smaller the country, the bigger the slice.",
    source: { label: "UN Statistics Division, via Wikipedia", url: "https://en.wikipedia.org/wiki/List_of_countries_and_dependencies_by_area" },
  },
  {
    id: "least-populous-states",
    title: "Least populous US states",
    measure: "Population",
    list: "state",
    order: "least",
    answers: [
      { id: "WY", label: "Wyoming", value: 588753, valueText: "588,753" },
      { id: "VT", label: "Vermont", value: 644663, valueText: "644,663" },
      { id: "AK", label: "Alaska", value: 737270, valueText: "737,270" },
      { id: "ND", label: "North Dakota", value: 799358, valueText: "799,358" },
      { id: "SD", label: "South Dakota", value: 935094, valueText: "935,094" },
      { id: "DE", label: "Delaware", value: 1059952, valueText: "1.06 million" },
      { id: "RI", label: "Rhode Island", value: 1114521, valueText: "1.11 million" },
      { id: "MT", label: "Montana", value: 1144694, valueText: "1.14 million" },
    ],
    note: "The smaller the population, the bigger the slice.",
    source: { label: "US Census Bureau, July 2025 estimates", url: "https://www.census.gov/newsroom/press-releases/2026/population-growth-slows.html" },
  },
  {
    id: "smallest-states",
    title: "Smallest US states by area",
    measure: "Total area",
    list: "state",
    order: "least",
    answers: [
      { id: "RI", label: "Rhode Island", value: 1545, valueText: "1,545 sq mi" },
      { id: "DE", label: "Delaware", value: 2489, valueText: "2,489 sq mi" },
      { id: "CT", label: "Connecticut", value: 5543, valueText: "5,543 sq mi" },
      { id: "NJ", label: "New Jersey", value: 8723, valueText: "8,723 sq mi" },
      { id: "NH", label: "New Hampshire", value: 9349, valueText: "9,349 sq mi" },
      { id: "VT", label: "Vermont", value: 9616, valueText: "9,616 sq mi" },
      { id: "MA", label: "Massachusetts", value: 10554, valueText: "10,554 sq mi" },
      { id: "HI", label: "Hawaii", value: 10932, valueText: "10,932 sq mi" },
    ],
    note: "Total area, land and water. The smaller the state, the bigger the slice.",
    source: { label: "US Census Bureau, state area measurements", url: "https://www.census.gov/geographies/reference-files/2010/geo/state-area.html" },
  },
  {
    id: "world-cup-wins",
    title: "Most men's World Cup wins",
    measure: "Titles",
    list: "worldcup",
    answers: [
      { id: "BRA", label: "Brazil", value: 5, valueText: "5" },
      { id: "DEU", label: "Germany", value: 4, valueText: "4" },
      { id: "ITA", label: "Italy", value: 4, valueText: "4" },
      { id: "ARG", label: "Argentina", value: 3, valueText: "3" },
      { id: "FRA", label: "France", value: 2, valueText: "2" },
      { id: "URY", label: "Uruguay", value: 2, valueText: "2" },
      { id: "ESP", label: "Spain", value: 2, valueText: "2" },
      { id: "GBR", label: "England", value: 1, valueText: "1" },
    ],
    note: "All-time, through 2026.",
    source: { label: "ABC News: Spain wins the 2026 World Cup", url: "https://abcnews.com/culture/story/spain-argentina-win-2026-world-cup-134824556" },
  },
  {
    id: "largest-economies",
    title: "Largest economies",
    measure: "GDP, 2026",
    list: "country",
    answers: [
      { id: "USA", label: "United States", value: 32.64, valueText: "$32.6 trillion" },
      { id: "CHN", label: "China", value: 21.55, valueText: "$21.6 trillion" },
      { id: "DEU", label: "Germany", value: 5.47, valueText: "$5.5 trillion" },
      { id: "JPN", label: "Japan", value: 4.34, valueText: "$4.3 trillion" },
      { id: "GBR", label: "United Kingdom", value: 4.27, valueText: "$4.3 trillion" },
      { id: "IND", label: "India", value: 4.06, valueText: "$4.1 trillion" },
      { id: "FRA", label: "France", value: 3.55, valueText: "$3.6 trillion" },
      { id: "RUS", label: "Russia", value: 2.86, valueText: "$2.9 trillion" },
    ],
    note: "Nominal GDP in 2026, in US dollars.",
    source: { label: "IMF World Economic Outlook, October 2026, via CEOWORLD", url: "https://ceoworld.biz/2026/11/05/global-gdp-2026-every-major-economy-ranked-by-the-imf/" },
  },
  {
    id: "world-heritage-sites",
    title: "Most UNESCO World Heritage Sites",
    measure: "Sites",
    list: "country",
    answers: [
      { id: "ITA", label: "Italy", value: 62, valueText: "62" },
      { id: "CHN", label: "China", value: 61, valueText: "61" },
      { id: "FRA", label: "France", value: 56, valueText: "56" },
      { id: "DEU", label: "Germany", value: 55, valueText: "55" },
      { id: "ESP", label: "Spain", value: 50, valueText: "50" },
      { id: "IND", label: "India", value: 45, valueText: "45" },
      { id: "MEX", label: "Mexico", value: 36, valueText: "36" },
      { id: "GBR", label: "United Kingdom", value: 35, valueText: "35" },
    ],
    note: "As of 2026. Sites shared across borders count for each country.",
    source: { label: "Business Today, September 2026", url: "https://www.businesstoday.in/india/story/from-italy-to-india-here-are-the-countries-with-the-most-unesco-world-heritage-sites-in-2026-555309-2026-09-14" },
  },
  {
    id: "winter-golds",
    title: "Most Winter Olympic gold medals",
    measure: "Gold medals",
    list: "olympic",
    answers: [
      { id: "NOR", label: "Norway", value: 166, valueText: "166" },
      { id: "USA", label: "United States", value: 126, valueText: "126" },
      { id: "DEU", label: "Germany", value: 112, valueText: "112" },
      { id: "CAN", label: "Canada", value: 82, valueText: "82" },
      { id: "URS", label: "Soviet Union", value: 78, valueText: "78" },
      { id: "AUT", label: "Austria", value: 76, valueText: "76" },
      { id: "SWE", label: "Sweden", value: 73, valueText: "73" },
      { id: "CHE", label: "Switzerland", value: 69, valueText: "69" },
    ],
    note: "All-time, through Milano Cortina 2026.",
    source: { label: "Topend Sports, all-time Winter medal tally", url: "https://www.topendsports.com/events/winter/medal-tally/all-time.htm" },
  },
  {
    id: "oil-producers",
    title: "Biggest oil producers",
    measure: "Oil production, 2023",
    list: "country",
    answers: [
      { id: "USA", label: "United States", value: 21.91, valueText: "21.9 million barrels a day" },
      { id: "SAU", label: "Saudi Arabia", value: 11.13, valueText: "11.1 million barrels a day" },
      { id: "RUS", label: "Russia", value: 10.75, valueText: "10.8 million barrels a day" },
      { id: "CAN", label: "Canada", value: 5.76, valueText: "5.8 million barrels a day" },
      { id: "CHN", label: "China", value: 5.26, valueText: "5.3 million barrels a day" },
      { id: "IRQ", label: "Iraq", value: 4.42, valueText: "4.4 million barrels a day" },
      { id: "BRA", label: "Brazil", value: 4.28, valueText: "4.3 million barrels a day" },
      { id: "ARE", label: "United Arab Emirates", value: 4.16, valueText: "4.2 million barrels a day" },
    ],
    note: "Crude oil and other petroleum liquids, in 2023.",
    source: { label: "US Energy Information Administration", url: "https://www.eia.gov/tools/faqs/faq.php?id=709&t=6" },
  },
  {
    id: "coffee-producers",
    title: "Biggest coffee producers",
    measure: "Coffee harvest, 2024/25",
    list: "country",
    answers: [
      { id: "BRA", label: "Brazil", value: 65.5, valueText: "65.5 million bags" },
      { id: "VNM", label: "Vietnam", value: 29.0, valueText: "29.0 million bags" },
      { id: "COL", label: "Colombia", value: 14.8, valueText: "14.8 million bags" },
      { id: "ETH", label: "Ethiopia", value: 11.46, valueText: "11.5 million bags" },
      { id: "IDN", label: "Indonesia", value: 10.7, valueText: "10.7 million bags" },
      { id: "UGA", label: "Uganda", value: 6.7, valueText: "6.7 million bags" },
      { id: "IND", label: "India", value: 6.059, valueText: "6.1 million bags" },
      { id: "HND", label: "Honduras", value: 5.2, valueText: "5.2 million bags" },
    ],
    note: "The 2024/25 harvest, in 60 kg bags.",
    source: { label: "USDA, Coffee: World Markets and Trade (July 2026)", url: "https://apps.fas.usda.gov/psdonline/circulars/2026/07/coffee.pdf" },
  },
  {
    id: "highest-states",
    title: "Highest US states",
    measure: "Highest point",
    list: "state",
    answers: [
      { id: "AK", label: "Alaska", value: 20310, valueText: "Denali, 20,310 ft" },
      { id: "CA", label: "California", value: 14505, valueText: "Mount Whitney, 14,505 ft" },
      { id: "CO", label: "Colorado", value: 14440, valueText: "Mount Elbert, 14,440 ft" },
      { id: "WA", label: "Washington", value: 14400, valueText: "Mount Rainier, 14,400 ft" },
      { id: "WY", label: "Wyoming", value: 13809, valueText: "Gannett Peak, 13,809 ft" },
      { id: "HI", label: "Hawaii", value: 13803, valueText: "Mauna Kea, 13,803 ft" },
      { id: "UT", label: "Utah", value: 13534, valueText: "Kings Peak, 13,534 ft" },
      { id: "NM", label: "New Mexico", value: 13167, valueText: "Wheeler Peak, 13,167 ft" },
    ],
    note: "Ranked by each state's highest point.",
    source: { label: "List of US state high points (NAVD 88)", url: "https://en.wikipedia.org/wiki/List_of_U.S._state_high_points" },
  },
  {
    id: "crust-elements",
    title: "Most common elements in Earth's crust",
    measure: "Share of the crust, by mass",
    list: "element",
    answers: [
      { id: "O", label: "Oxygen", value: 46.1, valueText: "46.1%" },
      { id: "Si", label: "Silicon", value: 28.2, valueText: "28.2%" },
      { id: "Al", label: "Aluminum", value: 8.23, valueText: "8.23%" },
      { id: "Fe", label: "Iron", value: 5.63, valueText: "5.63%" },
      { id: "Ca", label: "Calcium", value: 4.15, valueText: "4.15%" },
      { id: "Na", label: "Sodium", value: 2.36, valueText: "2.36%" },
      { id: "Mg", label: "Magnesium", value: 2.33, valueText: "2.33%" },
      { id: "K", label: "Potassium", value: 2.09, valueText: "2.09%" },
    ],
    note: "By mass. You can type an element's name or its symbol.",
    source: { label: "CRC Handbook of Chemistry and Physics, via Wikipedia", url: "https://en.wikipedia.org/wiki/Abundance_of_elements_in_Earth%27s_crust" },
  },
  {
    id: "densest-elements",
    title: "Densest elements",
    measure: "Density",
    list: "element",
    answers: [
      { id: "Os", label: "Osmium", value: 22.59, valueText: "22.59 g/cm³" },
      { id: "Ir", label: "Iridium", value: 22.56, valueText: "22.56 g/cm³" },
      { id: "Pt", label: "Platinum", value: 21.45, valueText: "21.45 g/cm³" },
      { id: "Re", label: "Rhenium", value: 21.02, valueText: "21.02 g/cm³" },
      { id: "Np", label: "Neptunium", value: 20.45, valueText: "20.45 g/cm³" },
      { id: "Pu", label: "Plutonium", value: 19.85, valueText: "19.85 g/cm³" },
      { id: "Au", label: "Gold", value: 19.3, valueText: "19.3 g/cm³" },
      { id: "W", label: "Tungsten", value: 19.25, valueText: "19.25 g/cm³" },
    ],
    note: "Measured densities.",
    source: { label: "List of chemical elements (Wikipedia)", url: "https://en.wikipedia.org/wiki/List_of_chemical_elements" },
  },
  {
    id: "largest-moons",
    title: "Largest moons in the Solar System",
    measure: "Diameter",
    list: "moon",
    answers: [
      { id: "ganymede", label: "Ganymede", value: 5264.5, valueText: "5,265 km (Jupiter)" },
      { id: "titan", label: "Titan", value: 5149.5, valueText: "5,150 km (Saturn)" },
      { id: "callisto", label: "Callisto", value: 4820.6, valueText: "4,821 km (Jupiter)" },
      { id: "io", label: "Io", value: 3648.4, valueText: "3,648 km (Jupiter)" },
      { id: "moon", label: "The Moon", value: 3474.8, valueText: "3,475 km (Earth)" },
      { id: "europa", label: "Europa", value: 3121.6, valueText: "3,122 km (Jupiter)" },
      { id: "triton", label: "Triton", value: 2706.8, valueText: "2,707 km (Neptune)" },
      { id: "titania", label: "Titania", value: 1576.8, valueText: "1,577 km (Uranus)" },
    ],
    source: { label: "List of Solar System objects by size (Wikipedia)", url: "https://en.wikipedia.org/wiki/List_of_Solar_System_objects_by_size" },
  },
  {
    id: "oldest-presidents",
    title: "Oldest presidents when they took office",
    measure: "Age at first inauguration",
    list: "president",
    answers: [
      { id: "p46", label: "Joe Biden", value: 28550, valueText: "78 years, 61 days" },
      { id: "p45", label: "Donald Trump", value: 25787, valueText: "70 years, 220 days" },
      { id: "p40", label: "Ronald Reagan", value: 25551, valueText: "69 years, 349 days" },
      { id: "p9", label: "William Henry Harrison", value: 24859, valueText: "68 years, 23 days" },
      { id: "p15", label: "James Buchanan", value: 24056, valueText: "65 years, 315 days" },
      { id: "p41", label: "George H. W. Bush", value: 23598, valueText: "64 years, 222 days" },
      { id: "p12", label: "Zachary Taylor", value: 23476, valueText: "64 years, 100 days" },
      { id: "p34", label: "Dwight D. Eisenhower", value: 22743, valueText: "62 years, 98 days" },
    ],
    note: "Age when they first became president.",
    source: { label: "List of presidents of the United States by age (Wikipedia)", url: "https://en.wikipedia.org/wiki/List_of_presidents_of_the_United_States_by_age" },
  },
  {
    id: "youngest-presidents",
    title: "Youngest presidents when they took office",
    measure: "Age at first inauguration",
    list: "president",
    order: "least",
    answers: [
      { id: "p26", label: "Theodore Roosevelt", value: 15662, valueText: "42 years, 322 days" },
      { id: "p35", label: "John F. Kennedy", value: 15941, valueText: "43 years, 236 days" },
      { id: "p42", label: "Bill Clinton", value: 16955, valueText: "46 years, 154 days" },
      { id: "p18", label: "Ulysses S. Grant", value: 17112, valueText: "46 years, 311 days" },
      { id: "p44", label: "Barack Obama", value: 17335, valueText: "47 years, 169 days" },
      { id: "p22", label: "Grover Cleveland", value: 17517, valueText: "47 years, 351 days" },
      { id: "p14", label: "Franklin Pierce", value: 17633, valueText: "48 years, 101 days" },
      { id: "p20", label: "James A. Garfield", value: 18002, valueText: "49 years, 105 days" },
    ],
    note: "Age when they first became president. The younger, the bigger the slice.",
    source: { label: "List of presidents of the United States by age (Wikipedia)", url: "https://en.wikipedia.org/wiki/List_of_presidents_of_the_United_States_by_age" },
  },
  {
    id: "pixar-box-office",
    title: "Pixar's highest-grossing films",
    measure: "Worldwide box office",
    list: "pixar",
    answers: [
      { id: "inside-out-2", label: "Inside Out 2", value: 1698.9, valueText: "$1.70 billion" },
      { id: "incredibles-2", label: "Incredibles 2", value: 1242.8, valueText: "$1.24 billion" },
      { id: "toy-story-5", label: "Toy Story 5", value: 1149.5, valueText: "$1.15 billion" },
      { id: "toy-story-4", label: "Toy Story 4", value: 1073.4, valueText: "$1.07 billion" },
      { id: "toy-story-3", label: "Toy Story 3", value: 1067.0, valueText: "$1.07 billion" },
      { id: "finding-dory", label: "Finding Dory", value: 1028.6, valueText: "$1.03 billion" },
      { id: "finding-nemo", label: "Finding Nemo", value: 871.0, valueText: "$871 million" },
      { id: "inside-out", label: "Inside Out", value: 857.6, valueText: "$858 million" },
    ],
    note: "Worldwide box office, as of November 2026.",
    source: { label: "List of Pixar films (Wikipedia); Toy Story 5 from The Numbers", url: "https://en.wikipedia.org/wiki/List_of_Pixar_films" },
  },
  {
    id: "disney-animation-box-office",
    title: "Disney Animation's highest-grossing films",
    measure: "Worldwide box office",
    list: "disney",
    answers: [
      { id: "zootopia-2", label: "Zootopia 2", value: 1859.2, valueText: "$1.86 billion" },
      { id: "frozen-2", label: "Frozen 2", value: 1450.0, valueText: "$1.45 billion" },
      { id: "frozen", label: "Frozen", value: 1290.0, valueText: "$1.29 billion" },
      { id: "moana-2", label: "Moana 2", value: 1059.0, valueText: "$1.06 billion" },
      { id: "zootopia", label: "Zootopia", value: 1024.0, valueText: "$1.02 billion" },
      { id: "the-lion-king", label: "The Lion King", value: 968.5, valueText: "$968 million" },
      { id: "big-hero-6", label: "Big Hero 6", value: 657.8, valueText: "$658 million" },
      { id: "moana", label: "Moana", value: 643.3, valueText: "$643 million" },
    ],
    note: "Walt Disney Animation Studios films only: not Pixar, and not the live-action remakes. Worldwide box office.",
    source: { label: "List of Walt Disney Animation Studios films (Wikipedia)", url: "https://en.wikipedia.org/wiki/List_of_Walt_Disney_Animation_Studios_films" },
  },
  {
    id: "mcu-box-office",
    title: "Highest-grossing Marvel Cinematic Universe films",
    measure: "Worldwide box office",
    list: "mcu",
    answers: [
      { id: "avengers-endgame", label: "Avengers: Endgame", value: 2799.4, valueText: "$2.80 billion" },
      { id: "spider-man-brand-new-day", label: "Spider-Man: Brand New Day", value: 2506.3, valueText: "$2.51 billion" },
      { id: "avengers-infinity-war", label: "Avengers: Infinity War", value: 2052.4, valueText: "$2.05 billion" },
      { id: "spider-man-no-way-home", label: "Spider-Man: No Way Home", value: 1928.0, valueText: "$1.93 billion" },
      { id: "the-avengers", label: "The Avengers", value: 1520.5, valueText: "$1.52 billion" },
      { id: "avengers-age-of-ultron", label: "Avengers: Age of Ultron", value: 1405.0, valueText: "$1.41 billion" },
      { id: "black-panther", label: "Black Panther", value: 1375.0, valueText: "$1.38 billion" },
      { id: "deadpool-wolverine", label: "Deadpool & Wolverine", value: 1338.1, valueText: "$1.34 billion" },
    ],
    note: "Worldwide box office, as of November 2026.",
    source: { label: "List of Marvel Cinematic Universe films (Wikipedia)", url: "https://en.wikipedia.org/wiki/List_of_Marvel_Cinematic_Universe_films" },
  },
  {
    id: "star-wars-box-office",
    title: "Highest-grossing Star Wars films",
    measure: "Worldwide box office",
    list: "starwars",
    answers: [
      { id: "the-force-awakens", label: "The Force Awakens", value: 2071.3, valueText: "$2.07 billion" },
      { id: "the-last-jedi", label: "The Last Jedi", value: 1334.4, valueText: "$1.33 billion" },
      { id: "the-rise-of-skywalker", label: "The Rise of Skywalker", value: 1077.0, valueText: "$1.08 billion" },
      { id: "rogue-one", label: "Rogue One", value: 1058.7, valueText: "$1.06 billion" },
      { id: "the-phantom-menace", label: "The Phantom Menace", value: 1046.5, valueText: "$1.05 billion" },
      { id: "revenge-of-the-sith", label: "Revenge of the Sith", value: 905.6, valueText: "$906 million" },
      { id: "star-wars-a-new-hope", label: "Star Wars: A New Hope", value: 775.4, valueText: "$775 million" },
      { id: "attack-of-the-clones", label: "Attack of the Clones", value: 653.8, valueText: "$654 million" },
    ],
    note: "Worldwide box office, including re-releases.",
    source: { label: "List of Star Wars films (Wikipedia)", url: "https://en.wikipedia.org/wiki/List_of_Star_Wars_films" },
  },
  {
    id: "best-selling-consoles",
    title: "Best-selling video game consoles",
    measure: "Units sold",
    list: "console",
    answers: [
      { id: "playstation-2", label: "PlayStation 2", value: 160, valueText: "160 million" },
      { id: "nintendo-switch", label: "Nintendo Switch", value: 157.2, valueText: "157.2 million" },
      { id: "nintendo-ds", label: "Nintendo DS", value: 154.02, valueText: "154.0 million" },
      { id: "game-boy", label: "Game Boy", value: 118.69, valueText: "118.7 million (with Game Boy Color)" },
      { id: "playstation-4", label: "PlayStation 4", value: 117.2, valueText: "117.2 million" },
      { id: "playstation", label: "PlayStation", value: 102.49, valueText: "102.5 million" },
      { id: "wii", label: "Wii", value: 101.63, valueText: "101.6 million" },
      { id: "playstation-5", label: "PlayStation 5", value: 97.9, valueText: "97.9 million" },
    ],
    note: "Home and handheld consoles, as of September 2026.",
    source: { label: "List of best-selling game consoles (Wikipedia); Switch and PS5 from Nintendo and Sony's September 2026 results", url: "https://en.wikipedia.org/wiki/List_of_best-selling_game_consoles" },
  },
  {
    id: "world-series-titles",
    title: "Most World Series titles",
    measure: "Titles",
    list: "mlbteam",
    answers: [
      { id: "new-york-yankees", label: "New York Yankees", value: 27, valueText: "27" },
      { id: "st-louis-cardinals", label: "St. Louis Cardinals", value: 11, valueText: "11" },
      { id: "los-angeles-dodgers", label: "Los Angeles Dodgers", value: 9, valueText: "9" },
      { id: "athletics", label: "Athletics", value: 9, valueText: "9" },
      { id: "boston-red-sox", label: "Boston Red Sox", value: 9, valueText: "9" },
      { id: "san-francisco-giants", label: "San Francisco Giants", value: 8, valueText: "8" },
      { id: "cincinnati-reds", label: "Cincinnati Reds", value: 5, valueText: "5" },
      { id: "pittsburgh-pirates", label: "Pittsburgh Pirates", value: 5, valueText: "5" },
    ],
    note: "All-time, through 2026. Titles count for the team wherever it was based.",
    source: { label: "List of World Series champions (Wikipedia)", url: "https://en.wikipedia.org/wiki/List_of_World_Series_champions" },
  },
  {
    id: "career-home-runs",
    title: "Most career home runs (MLB)",
    measure: "Home runs",
    list: "mlbplayer",
    answers: [
      { id: "barry-bonds", label: "Barry Bonds", value: 762, valueText: "762" },
      { id: "hank-aaron", label: "Hank Aaron", value: 755, valueText: "755" },
      { id: "babe-ruth", label: "Babe Ruth", value: 714, valueText: "714" },
      { id: "albert-pujols", label: "Albert Pujols", value: 703, valueText: "703" },
      { id: "alex-rodriguez", label: "Alex Rodriguez", value: 696, valueText: "696" },
      { id: "willie-mays", label: "Willie Mays", value: 660, valueText: "660" },
      { id: "ken-griffey-jr", label: "Ken Griffey Jr.", value: 630, valueText: "630" },
      { id: "jim-thome", label: "Jim Thome", value: 612, valueText: "612" },
    ],
    note: "Regular season, all-time.",
    source: { label: "List of MLB career home run leaders (Wikipedia)", url: "https://en.wikipedia.org/wiki/List_of_Major_League_Baseball_career_home_run_leaders" },
  },
  {
    id: "grand-slam-titles",
    title: "Most men's Grand Slam singles titles",
    measure: "Titles",
    list: "tennis",
    answers: [
      { id: "novak-djokovic", label: "Novak Djokovic", value: 24, valueText: "24" },
      { id: "rafael-nadal", label: "Rafael Nadal", value: 22, valueText: "22" },
      { id: "roger-federer", label: "Roger Federer", value: 20, valueText: "20" },
      { id: "pete-sampras", label: "Pete Sampras", value: 14, valueText: "14" },
      { id: "roy-emerson", label: "Roy Emerson", value: 12, valueText: "12" },
      { id: "bjorn-borg", label: "Bjorn Borg", value: 11, valueText: "11" },
      { id: "rod-laver", label: "Rod Laver", value: 11, valueText: "11" },
      { id: "bill-tilden", label: "Bill Tilden", value: 10, valueText: "10" },
    ],
    note: "Men's singles, through the 2026 US Open.",
    source: { label: "Men's Grand Slam winners, Too Many Rackets", url: "https://toomanyrackets.com/mens-grand-slam-winners/" },
  },
  {
    id: "f1-race-wins",
    title: "Most Formula 1 race wins",
    measure: "Race wins",
    list: "f1",
    answers: [
      { id: "lewis-hamilton", label: "Lewis Hamilton", value: 105, valueText: "105" },
      { id: "michael-schumacher", label: "Michael Schumacher", value: 91, valueText: "91" },
      { id: "max-verstappen", label: "Max Verstappen", value: 71, valueText: "71" },
      { id: "sebastian-vettel", label: "Sebastian Vettel", value: 53, valueText: "53" },
      { id: "alain-prost", label: "Alain Prost", value: 51, valueText: "51" },
      { id: "ayrton-senna", label: "Ayrton Senna", value: 41, valueText: "41" },
      { id: "fernando-alonso", label: "Fernando Alonso", value: 32, valueText: "32" },
      { id: "nigel-mansell", label: "Nigel Mansell", value: 31, valueText: "31" },
    ],
    note: "Through the end of the 2025 season.",
    source: { label: "Motorsport.com, all-time F1 wins list", url: "https://www.motorsport.com/f1/news/formula-1-all-time-driver-wins-list/10763731/" },
  },
  {
    id: "champions-league-titles",
    title: "Most Champions League titles",
    measure: "Titles",
    list: "club",
    answers: [
      { id: "real-madrid", label: "Real Madrid", value: 15, valueText: "15" },
      { id: "ac-milan", label: "AC Milan", value: 7, valueText: "7" },
      { id: "bayern-munich", label: "Bayern Munich", value: 6, valueText: "6" },
      { id: "liverpool", label: "Liverpool", value: 6, valueText: "6" },
      { id: "barcelona", label: "Barcelona", value: 5, valueText: "5" },
      { id: "ajax", label: "Ajax", value: 4, valueText: "4" },
      { id: "inter-milan", label: "Inter Milan", value: 3, valueText: "3" },
      { id: "manchester-united", label: "Manchester United", value: 3, valueText: "3" },
    ],
    note: "Including the European Cup, through 2026.",
    source: { label: "UEFA: PSG retain the Champions League (2026)", url: "https://www.uefa.com/uefachampionsleague/news/02a5-20c02e59f219-15e92acdc717-1000/" },
  },
];

export const CATEGORIES: Category[] = DATA.map((c) => {
  const points = splitPoints(c.answers.map((a) => (c.order === "least" ? 1 / a.value : a.value)));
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
