// Slice categories as they were, so games and Daily pies from before a change still show (and play) right.
// - A category that's been played is never deleted: it moves to RETIRED, so an old Daily pie that has it can still be
//   played, and its games still show it.
// - Games saved since December 2026 keep their own copy of each category's answers, so changing the answers is safe.
//   Older games only remember who found each answer by its place in the list: EARLIER keeps the answers they were
//   played with, for the categories changed since the Daily began.
import type { CategoryData } from "./categories";

/** Categories no longer picked for new games. Old Daily pies that had one can still be played. */
export const RETIRED: CategoryData[] = [
  {
    id: "mexico-cities",
    title: "Most populous cities in Mexico after Mexico City",
    topic: "cities",
    measure: "Population, 2020 census",
    answers: [
      { id: "tijuana", label: "Tijuana", value: 1_810_645, valueText: "1.81 million", aliases: ["TJ"] },
      { id: "ecatepec", label: "Ecatepec", value: 1_643_623, valueText: "1.64 million", aliases: ["Ecatepec de Morelos"] },
      {
        id: "leon",
        label: "León",
        value: 1_579_803,
        valueText: "1.58 million",
        aliases: ["Leon", "León de los Aldama", "Leon Guanajuato"],
      },
      {
        id: "puebla",
        label: "Puebla",
        value: 1_542_232,
        valueText: "1.54 million",
        aliases: ["Puebla de Zaragoza", "Heroica Puebla de Zaragoza"],
      },
      {
        id: "ciudad-juarez",
        label: "Ciudad Juárez",
        value: 1_501_551,
        valueText: "1.50 million",
        aliases: ["Juarez", "Juárez", "Ciudad Juarez", "Cd Juarez"],
      },
      { id: "zapopan", label: "Zapopan", value: 1_476_491, valueText: "1.48 million" },
      { id: "guadalajara", label: "Guadalajara", value: 1_385_629, valueText: "1.39 million", aliases: ["GDL"] },
      { id: "monterrey", label: "Monterrey", value: 1_142_952, valueText: "1.14 million", aliases: ["Monterey"] },
    ],
    note: "Within city limits.",
    source: {
      label: "INEGI 2020 census, via List of cities in Mexico (Wikipedia)",
      url: "https://en.wikipedia.org/wiki/List_of_cities_in_Mexico",
    },
  },
];

/** A category's answers before a change, for games that finished before `until` (when the change went live). */
export const EARLIER: { id: string; until: string; answers: CategoryData["answers"] }[] = [
  {
    id: "common-surnames",
    until: "2026-11-24T22:24:30Z",
    answers: [
      { id: "smith", label: "Smith", value: 2442977, valueText: "2.44 million" },
      { id: "johnson", label: "Johnson", value: 1932812, valueText: "1.93 million" },
      { id: "williams", label: "Williams", value: 1625252, valueText: "1.63 million" },
      { id: "brown", label: "Brown", value: 1437026, valueText: "1.44 million" },
      { id: "jones", label: "Jones", value: 1425470, valueText: "1.43 million" },
      { id: "garcia", label: "Garcia", value: 1166120, valueText: "1.17 million", aliases: ["García"] },
      { id: "miller", label: "Miller", value: 1161437, valueText: "1.16 million" },
      { id: "davis", label: "Davis", value: 1116357, valueText: "1.12 million" },
    ],
  },
  {
    id: "planets",
    until: "2026-11-30T07:13:00Z",
    answers: [
      { id: "jupiter", label: "Jupiter", value: 139820, valueText: "139,820 km across" },
      { id: "saturn", label: "Saturn", value: 116460, valueText: "116,460 km across" },
      { id: "uranus", label: "Uranus", value: 50724, valueText: "50,724 km across" },
      { id: "neptune", label: "Neptune", value: 49244, valueText: "49,244 km across" },
      { id: "earth", label: "Earth", value: 12742, valueText: "12,742 km across" },
      { id: "venus", label: "Venus", value: 12104, valueText: "12,104 km across" },
      { id: "mars", label: "Mars", value: 6779, valueText: "6,779 km across" },
      { id: "mercury", label: "Mercury", value: 4879, valueText: "4,879 km across" },
    ],
  },
  {
    id: "survey-music-decade",
    until: "2026-12-03T04:33:45Z",
    answers: [
      { id: "1980s", label: "1980s", value: 18, valueText: "18%", aliases: ["80s", "'80s", "1980", "Eighties", "The 80s", "The eighties"] },
      {
        id: "1970s",
        label: "1970s",
        value: 17,
        valueText: "17%",
        aliases: ["70s", "'70s", "1970", "Seventies", "The 70s", "The seventies"],
      },
      { id: "1960s", label: "1960s", value: 12, valueText: "12%", aliases: ["60s", "'60s", "1960", "Sixties", "The 60s", "The sixties"] },
      { id: "1990s", label: "1990s", value: 12, valueText: "12%", aliases: ["90s", "'90s", "1990", "Nineties", "The 90s", "The nineties"] },
      {
        id: "2000s",
        label: "2000s",
        value: 10,
        valueText: "10%",
        aliases: ["2000", "Two thousands", "The 2000s", "Aughts", "The aughts", "Noughties"],
      },
      {
        id: "2020s",
        label: "2020s",
        value: 10,
        valueText: "10%",
        aliases: ["2020", "20s", "Twenties", "The 2020s", "Now", "Today", "This decade"],
      },
      {
        id: "2010s",
        label: "2010s",
        value: 5,
        valueText: "5%",
        aliases: ["2010", "10s", "Tens", "Twenty-tens", "Twenty tens", "The 2010s"],
      },
      { id: "1950s", label: "1950s", value: 4, valueText: "4%", aliases: ["50s", "'50s", "1950", "Fifties", "The 50s", "The fifties"] },
    ],
  },
  {
    id: "valuable-nba-teams",
    until: "2026-12-13T11:55:56Z",
    answers: [
      {
        id: "golden-state-warriors",
        label: "Golden State Warriors",
        value: 11.0,
        valueText: "$11 billion",
        aliases: ["Warriors", "Golden State", "Dubs"],
      },
      { id: "los-angeles-lakers", label: "Los Angeles Lakers", value: 10.0, valueText: "$10 billion", aliases: ["Lakers", "LA Lakers"] },
      { id: "new-york-knicks", label: "New York Knicks", value: 9.75, valueText: "$9.75 billion", aliases: ["Knicks"] },
      {
        id: "los-angeles-clippers",
        label: "Los Angeles Clippers",
        value: 7.5,
        valueText: "$7.5 billion",
        aliases: ["Clippers", "LA Clippers"],
      },
      { id: "boston-celtics", label: "Boston Celtics", value: 6.7, valueText: "$6.7 billion", aliases: ["Celtics"] },
      { id: "chicago-bulls", label: "Chicago Bulls", value: 6.0, valueText: "$6 billion", aliases: ["Bulls"] },
      { id: "houston-rockets", label: "Houston Rockets", value: 5.9, valueText: "$5.9 billion", aliases: ["Rockets"] },
      { id: "miami-heat", label: "Miami Heat", value: 5.7, valueText: "$5.7 billion", aliases: ["Heat"] },
    ],
  },
  {
    id: "valuable-mlb-teams",
    until: "2026-12-13T11:55:56Z",
    answers: [
      { id: "new-york-yankees", label: "New York Yankees", value: 8.2, valueText: "$8.2 billion" },
      { id: "los-angeles-dodgers", label: "Los Angeles Dodgers", value: 6.8, valueText: "$6.8 billion" },
      { id: "boston-red-sox", label: "Boston Red Sox", value: 4.8, valueText: "$4.8 billion" },
      { id: "chicago-cubs", label: "Chicago Cubs", value: 4.6, valueText: "$4.6 billion" },
      { id: "san-francisco-giants", label: "San Francisco Giants", value: 4.0, valueText: "$4 billion" },
      { id: "new-york-mets", label: "New York Mets", value: 3.2, valueText: "$3.2 billion" },
      { id: "philadelphia-phillies", label: "Philadelphia Phillies", value: 3.1, valueText: "$3.1 billion" },
      { id: "atlanta-braves", label: "Atlanta Braves", value: 3.0, valueText: "$3 billion" },
    ],
  },
  {
    id: "fast-food-sales",
    until: "2026-12-13T11:55:56Z",
    answers: [
      {
        id: "mcdonalds",
        label: "McDonald's",
        value: 53_469,
        valueText: "$53.5 billion",
        aliases: ["McDonalds", "Mickey D's", "Mickey Ds", "Maccas", "Mcdonald", "MCD"],
      },
      { id: "starbucks", label: "Starbucks", value: 30_400, valueText: "$30.4 billion", aliases: ["SBUX"] },
      {
        id: "chick-fil-a",
        label: "Chick-fil-A",
        value: 22_746,
        valueText: "$22.7 billion",
        aliases: ["Chick fil A", "Chickfila", "Chik-fil-A"],
      },
      { id: "taco-bell", label: "Taco Bell", value: 16_200, valueText: "$16.2 billion" },
      { id: "wendys", label: "Wendy's", value: 12_554, valueText: "$12.6 billion", aliases: ["Wendys", "WEN"] },
      { id: "dunkin", label: "Dunkin'", value: 12_468, valueText: "$12.5 billion", aliases: ["Dunkin", "Dunkin Donuts", "Dunkin' Donuts"] },
      { id: "chipotle", label: "Chipotle", value: 11_111, valueText: "$11.1 billion", aliases: ["Chipotle Mexican Grill", "CMG"] },
      { id: "burger-king", label: "Burger King", value: 10_980, valueText: "$11.0 billion", aliases: ["BK"] },
    ],
  },
  {
    id: "f1-race-wins",
    until: "2026-12-13T11:55:56Z",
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
  },
  {
    id: "f1-titles-by-country",
    until: "2026-12-13T11:55:56Z",
    answers: [
      { id: "GBR", label: "United Kingdom", value: 21, valueText: "21" },
      { id: "DEU", label: "Germany", value: 12, valueText: "12" },
      { id: "BRA", label: "Brazil", value: 8, valueText: "8" },
      { id: "ARG", label: "Argentina", value: 5, valueText: "5" },
      {
        id: "AUS",
        label: "Australia / Austria / Finland / France / Netherlands",
        value: 4,
        valueText: "4 each",
        altIds: ["AUT", "FIN", "FRA", "NLD"],
      },
    ],
  },
  {
    id: "miss-universe",
    until: "2026-12-13T11:55:56Z",
    answers: [
      {
        id: "united-states",
        label: "United States",
        value: 9,
        valueText: "9",
        aliases: ["USA", "US", "America", "United States of America"],
      },
      { id: "venezuela", label: "Venezuela", value: 7, valueText: "7" },
      { id: "puerto-rico", label: "Puerto Rico", value: 5, valueText: "5" },
      { id: "mexico", label: "Mexico", value: 4, valueText: "4", aliases: ["México"] },
      { id: "philippines", label: "Philippines", value: 4, valueText: "4", aliases: ["The Philippines", "Phillipines"] },
      { id: "india", label: "India / South Africa / Sweden", value: 3, valueText: "3", aliases: ["India", "South Africa", "Sweden"] },
    ],
  },
  {
    id: "common-passwords",
    until: "2026-12-13T11:55:56Z",
    answers: [
      { id: "123456", label: "123456", value: 21_627_656, valueText: "21.6 million" },
      { id: "admin", label: "admin", value: 21_030_012, valueText: "21.0 million" },
      { id: "12345678", label: "12345678", value: 8_274_408, valueText: "8.3 million" },
      { id: "123456789", label: "123456789", value: 5_673_712, valueText: "5.7 million" },
      { id: "12345", label: "12345", value: 3_950_777, valueText: "4.0 million" },
      { id: "password", label: "password", value: 3_545_119, valueText: "3.5 million" },
      { id: "aa123456", label: "Aa123456", value: 2_520_728, valueText: "2.5 million" },
      { id: "1234567890", label: "1234567890", value: 1_418_939, valueText: "1.4 million" },
    ],
  },
  {
    id: "largest-companies-revenue",
    until: "2026-12-13T11:55:56Z",
    answers: [
      { id: "amazon", label: "Amazon", value: 716, valueText: "$716 billion", aliases: ["AMZN"] },
      { id: "walmart", label: "Walmart", value: 713, valueText: "$713 billion", aliases: ["WMT"] },
      {
        id: "state-grid",
        label: "State Grid",
        value: 545,
        valueText: "$545 billion",
        aliases: ["State Grid Corporation of China", "State Grid China"],
      },
      { id: "saudi-aramco", label: "Saudi Aramco", value: 480, valueText: "$480 billion", aliases: ["Aramco", "2222"] },
      {
        id: "china-national-petroleum",
        label: "China National Petroleum",
        value: 476,
        valueText: "$476 billion",
        aliases: ["CNPC", "PetroChina", "China National Petroleum Corporation"],
      },
      { id: "sinopec", label: "Sinopec", value: 429, valueText: "$429 billion", aliases: ["China Petrochemical", "Sinopec Group"] },
      { id: "apple", label: "Apple", value: 416, valueText: "$416 billion", aliases: ["AAPL"] },
      { id: "alphabet", label: "Alphabet", value: 402, valueText: "$402 billion", aliases: ["Google", "GOOGL", "GOOG"] },
    ],
  },
];
