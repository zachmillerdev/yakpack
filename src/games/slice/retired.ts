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
];
