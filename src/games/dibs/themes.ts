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
];

export function getTheme(id: string): Theme | undefined {
  return THEMES.find((t) => t.id === id);
}
