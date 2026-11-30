// Dibs' themes: each grid has one, and its words score double. Which words belong to each is in data/themes.json,
// built by scripts/dibs/build.mjs. No imports: the data build loads this file directly.

export interface Theme {
  id: string;
  title: string;
  emoji: string;
  /** What to ask for when building the theme's word list. */
  describe: string;
  /** Other themes whose words count for this one too (Nature: every animal). */
  includes?: string[];
}

export const THEMES: Theme[] = [
  { id: "food", title: "Food", emoji: "🍽️", describe: "food, dishes, ingredients, fruit, vegetables, snacks and drinks" },
  { id: "animals", title: "Animals", emoji: "🐾", describe: "animals of any kind: mammals, birds, fish, insects, reptiles" },
  {
    id: "nature",
    title: "Nature",
    emoji: "🌿",
    describe:
      "the natural world: plants, trees, landscapes, rocks, water, weather, wildlife and the lives of animals (nests, burrows, molting)",
    includes: ["animals"],
  },
  { id: "body", title: "Body", emoji: "💪", describe: "parts of the human body" },
  { id: "home", title: "Home", emoji: "🏠", describe: "things in and around a house: rooms, furniture, household objects" },
  { id: "clothing", title: "Clothing", emoji: "👕", describe: "clothes, shoes, hats, accessories and fabrics" },
  { id: "kitchen", title: "Kitchen", emoji: "🍳", describe: "kitchen tools, utensils, appliances and cooking actions" },
  { id: "music", title: "Music", emoji: "🎵", describe: "music: instruments, notes, songs, genres and musical terms" },
  { id: "sports", title: "Sports", emoji: "⚽", describe: "sports, games, equipment and athletic actions" },
  { id: "ocean", title: "Ocean", emoji: "🌊", describe: "the sea and seaside: sea creatures, boats, beaches, tides" },
  { id: "garden", title: "Garden", emoji: "🌷", describe: "gardens and gardening: flowers, plants, tools, soil" },
  { id: "colors", title: "Colors", emoji: "🎨", describe: "colors and shades" },
  { id: "weather", title: "Weather", emoji: "🌦️", describe: "weather, seasons and the sky: rain, wind, storms, clouds, temperature" },
  { id: "travel", title: "Travel", emoji: "✈️", describe: "travel and getting around: vehicles, trips, roads, luggage, places to stay" },
  {
    id: "tools",
    title: "Tools",
    emoji: "🔨",
    describe: "tools, hardware and workshop jobs: hammers, saws, nails, bolts, building and fixing",
  },
  { id: "space", title: "Space", emoji: "🚀", describe: "outer space: stars, planets, moons, comets, rockets and astronauts" },
  { id: "money", title: "Money", emoji: "💰", describe: "money: cash, coins, banking, buying, selling, prices, saving and spending" },
  {
    id: "fantasy",
    title: "Fantasy",
    emoji: "🧙",
    describe: "fantasy and fairy tales: magic, wizards, dragons, castles, knights, quests and mythical creatures",
  },
  { id: "farm", title: "Farm", emoji: "🚜", describe: "farms and farming: farm animals, crops, barns, tractors, fields and farm work" },
  {
    id: "party",
    title: "Party",
    emoji: "🎉",
    describe: "parties and celebrations: birthdays, cake, gifts, games, dancing, guests and decorations",
  },
  { id: "school", title: "School", emoji: "🎒", describe: "school: classes, subjects, teachers, students, supplies, tests and homework" },
  {
    id: "jobs",
    title: "Jobs",
    emoji: "👷",
    describe: "jobs and work: occupations, workers, offices, bosses, pay and what people do at work",
  },
  {
    id: "spooky",
    title: "Spooky",
    emoji: "🎃",
    describe: "spooky things and Halloween: ghosts, witches, monsters, graveyards, bats, costumes and fright",
  },
  {
    id: "movies",
    title: "Movies",
    emoji: "🎬",
    describe: "movies and filmmaking: actors, scenes, cameras, cinemas, genres, tickets and popcorn",
  },
  {
    id: "camping",
    title: "Camping",
    emoji: "⛺",
    describe: "camping and the outdoors: tents, campfires, hiking, trails, gear and sleeping outside",
  },
  {
    id: "health",
    title: "Health",
    emoji: "🩺",
    describe: "health and medicine: doctors, nurses, hospitals, illnesses, injuries, medicine and getting well",
  },
];

export function getTheme(id: string): Theme | undefined {
  return THEMES.find((t) => t.id === id);
}
