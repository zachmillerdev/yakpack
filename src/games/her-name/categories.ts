// Her name's categories: the topics for the Daily roll call's rounds. Which women belong to each is worked out from
// Wikidata by scripts/her-name/build.mjs and shipped in data/women.json; this file only names them, so the Worker
// can use it without the data. To add one: add it here and its query in scripts/her-name/queries.mjs (or its rule in
// derived.mjs, for one worked out from the list itself), then rebuild.

export interface Category {
  id: string;
  title: string;
  /**
   * Categories in the same group overlap a lot (Singers, Pop singers), so a day never has two of them. A mix of two
   * (American singers) is in both their groups.
   */
  group?: string | string[];
  /** Shown under the title when it needs saying what counts. One short sentence; never names an answer. */
  note?: string;
  /**
   * A broad occupation, used to sort your Name them all list into fields. Only occupations: Wikidata's are the most
   * reliable, and a few broad ones keep the list of fields short (no Pop singers next to Singers).
   */
  field?: boolean;
  /** No longer picked for a roll call (unreliable data, or replaced), but kept so days that already have it still work. */
  retired?: boolean;
}

/**
 * The first-name letters with over 1,000 women each, a category apiece ("letter-m"). In the Daily they're one item, a
 * letter picked for the day (worker/her-name-daily.ts). Keep in step with LETTERS in scripts/her-name/derived.mjs.
 */
export const LETTERS = "ABCDEFGHIJKLMNPRSTVY".split("");

export const CATEGORIES: Category[] = [
  // Jobs
  { id: "politicians", title: "Politicians", field: true, group: "politics" },
  { id: "actresses", title: "Actresses", field: true, group: "film" },
  { id: "singers", title: "Singers", field: true, group: "music" },
  { id: "pop-singers", title: "Pop singers", group: "music" },
  { id: "writers", title: "Writers", field: true, group: "writing" },
  { id: "poets", title: "Poets", group: "writing" },
  { id: "screenwriters", title: "Screenwriters", group: "film", retired: true },
  { id: "scientists", title: "Scientists", field: true, group: "science" },
  { id: "medicine", title: "Doctors and nurses", field: true, group: "science" },
  { id: "thinkers", title: "Thinkers", retired: true, note: "Philosophers, economists, historians and psychologists." },
  { id: "artists", title: "Artists", field: true, note: "Painters, sculptors, photographers and illustrators." },
  { id: "film-directors", title: "Film directors", field: true, group: "film" },
  { id: "journalists", title: "Journalists", field: true, group: "media" },
  { id: "comedians", title: "Comedians", field: true },
  { id: "models", title: "Models", field: true, group: "models" },
  { id: "dancers", title: "Dancers", field: true },
  { id: "composers", title: "Composers", group: "music", retired: true },
  { id: "instrumentalists", title: "Musicians who play an instrument", group: "music" },
  { id: "broadcasters", title: "TV and radio hosts", field: true, group: "media" },
  { id: "law", title: "Lawyers and judges", field: true, group: "politics" },
  { id: "business", title: "Businesswomen", field: true, group: "business" },
  // Public life
  { id: "activists", title: "Activists", field: true },
  { id: "royalty", title: "Royalty", group: "royals" },
  {
    id: "leaders-spouses",
    title: "Married to a world leader",
    group: "royals",
    note: "Presidents' and prime ministers' wives, and queens consort.",
  },
  // Sports
  { id: "athletes", title: "Athletes", field: true, group: "sport", note: "Any sport." },
  { id: "tennis", title: "Tennis players", group: "sport" },
  { id: "soccer", title: "Soccer players", group: "sport" },
  { id: "swimmers", title: "Swimmers", group: "sport" },
  { id: "track", title: "Track and field athletes", group: "sport" },
  { id: "team-sports", title: "Team sport players", group: "sport", note: "Basketball, volleyball, hockey, rugby and more." },
  { id: "winter-sports", title: "Winter sport athletes", group: "sport" },
  { id: "gymnastics-skating", title: "Gymnasts and figure skaters", group: "sport" },
  // Eras and lifespans
  { id: "born-before-1500", title: "Born before 1500", group: "era" },
  { id: "born-1500-1799", title: "Born 1500–1799", group: "era" },
  { id: "born-1800s", title: "Born in the 1800s", group: "era" },
  { id: "born-1900-1939", title: "Born 1900–1939", group: "era" },
  // Twenty years at a time before 1980, a decade at a time after.
  { id: "born-1940-1959", title: "Born 1940–1959", group: "era" },
  { id: "born-1960-1979", title: "Born 1960–1979", group: "era" },
  { id: "born-1980s", title: "Born in the 1980s", group: "era" },
  { id: "born-1990s", title: "Born in the 1990s", group: "era" },
  { id: "born-2000-later", title: "Born in 2000 or later", group: "era" },
  // Replaced by the ones above.
  { id: "born-1940-1969", title: "Born 1940–1969", group: "era", retired: true },
  { id: "born-1950s", title: "Born in the 1950s", group: "era", retired: true },
  { id: "born-1960s", title: "Born in the 1960s", group: "era", retired: true },
  { id: "born-1970s", title: "Born in the 1970s", group: "era", retired: true },
  { id: "born-1970-1989", title: "Born 1970–1989", group: "era", retired: true },
  { id: "born-1990-later", title: "Born in 1990 or later", group: "era", retired: true },
  { id: "died-before-40", title: "Died before 40", group: "lifespan" },
  { id: "lived-to-90", title: "Lived to 90 or older", group: "lifespan" },
  { id: "alive-over-80", title: "Alive and over 80", group: "lifespan" },
  { id: "died-2010s", title: "Died in the 2010s", group: "lifespan" },
  { id: "died-2020s", title: "Died in the 2020s", group: "lifespan" },
  // Places
  { id: "american", title: "American", group: "americas" },
  { id: "british", title: "British", group: "europe" },
  { id: "french", title: "French", group: "europe" },
  { id: "indian", title: "Indian", group: "asia" },
  { id: "japanese", title: "Japanese", group: "asia" },
  { id: "russian", title: "Russian or Soviet", group: "europe" },
  { id: "german", title: "German", group: "europe" },
  { id: "korean", title: "Korean", group: "asia", note: "South or North Korean." },
  { id: "born-in-africa", title: "Born in Africa" },
  { id: "born-in-south-america", title: "Born in South America", group: "americas" },
  // Names
  { id: "one-name", title: "Known by one name", group: "names", note: "One word, no surname." },
  { id: "matching-initials", title: "Matching initials", group: "names", note: "First and last names start with the same letter." },
  { id: "three-names", title: "A three-part name", group: "names", note: "Hyphens and words like “of” count. No initials." },
  { id: "hyphenated-surnames", title: "A hyphenated last name", group: "names" },
  { id: "word-first-names", title: "First name is also a word", group: "names", note: "Like a flower, a gem, a virtue or a month." },
  ...LETTERS.map((l) => ({
    id: `letter-${l.toLowerCase()}`,
    title: `First name starts with ${l}`,
    group: "names",
    note: "Her first name as it's usually written.",
  })),
  // Mixes
  { id: "actress-singers", title: "Actresses who also sing", group: ["film", "music"] },
  // Too close to Models and to Musicians who play an instrument.
  { id: "actress-models", title: "Actresses who also model", group: ["film", "models"], retired: true },
  { id: "singer-instrumentalists", title: "Singers who play an instrument", group: "music", retired: true },
  { id: "british-actresses", title: "British actresses", group: ["film", "europe"] },
  { id: "american-singers", title: "American singers", group: ["music", "americas"] },
  { id: "american-athletes", title: "American athletes", group: ["sport", "americas"] },
  { id: "royalty-before-1800", title: "Royalty born before 1800", group: ["royals", "era"] },
  { id: "actresses-1990-later", title: "Actresses born in 1990 or later", group: ["film", "era"] },
  { id: "singers-1990-later", title: "Singers born in 1990 or later", group: ["music", "era"] },
  { id: "american-pop-singers", title: "American pop singers", group: ["music", "americas"] },
  { id: "american-businesswomen", title: "American businesswomen", group: ["business", "americas"] },
  { id: "american-politicians", title: "American politicians", group: ["politics", "americas"] },
  { id: "models-1990-later", title: "Models born in 1990 or later", group: ["models", "era"] },
  // Small lists
  { id: "us-first-ladies", title: "US first ladies", group: "royals" },
  { id: "oscar-actresses", title: "Oscar-winning actresses", group: "film", note: "Best Actress or Best Supporting Actress." },
  {
    id: "oscar-nominees",
    title: "Oscar-nominated actresses",
    group: "film",
    note: "Best Actress or Best Supporting Actress, winners too.",
  },
  { id: "grammy-winners", title: "Grammy winners", group: "music", note: "Any Grammy." },
  { id: "married-actor", title: "Married to an actor", group: "married", note: "At any time, divorced or not." },
];

/** How hard a category is: the Daily plays one of each, easy first. */
export type Level = "easy" | "medium" | "hard";
export const LEVELS: Level[] = ["easy", "medium", "hard"];

/**
 * Sorted by how many of a category's women are in the top 1,500 (Household name and Familiar), then cut into thirds,
 * about 25 each so each third can go 21 days without a repeat. The first-name letters, and anything not listed, are
 * medium.
 */
const EASY = new Set([
  "actresses",
  "american",
  "born-1960-1979",
  "married-actor",
  "singers",
  "born-1980s",
  "models",
  "actress-singers",
  "american-singers",
  "british",
  "born-1990s",
  "film-directors",
  "born-1940-1959",
  "actresses-1990-later",
  "pop-singers",
  "oscar-nominees",
  "british-actresses",
  "american-pop-singers",
  "instrumentalists",
  "matching-initials",
  "dancers",
  "singers-1990-later",
  "born-1900-1939",
  "oscar-actresses",
]);
const HARD = new Set([
  "lived-to-90",
  "american-athletes",
  "born-1800s",
  "law",
  "german",
  "born-1500-1799",
  "royalty-before-1800",
  "poets",
  "born-in-south-america",
  "scientists",
  "born-in-africa",
  "hyphenated-surnames",
  "medicine",
  "team-sports",
  "korean",
  "winter-sports",
  "born-before-1500",
  "russian",
  "us-first-ladies",
  "tennis",
  "gymnastics-skating",
  "japanese",
  "soccer",
  "track",
  "swimmers",
]);

export function levelOf(id: string): Level {
  return EASY.has(id) ? "easy" : HARD.has(id) ? "hard" : "medium";
}

/**
 * What goes before a category's title when it's played: "Name women who are" + "Scientists", but "Name women who" +
 * "Died before 40" for titles that start with what they did, "Name women whose" + "First name starts with M", and
 * "Name women with" + "Matching initials" or "A three-part name".
 */
export function promptLead(c: Category): string {
  if (/^(Born|Died|Lived|Married)\b/.test(c.title)) return "Name women who";
  if (c.title.startsWith("First name")) return "Name women whose";
  if (/^(Matching|A )/.test(c.title)) return "Name women with";
  return "Name women who are";
}

export function getCategory(id: string): Category | undefined {
  return CATEGORIES.find((c) => c.id === id);
}
