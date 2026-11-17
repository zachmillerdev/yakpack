// Her name's categories: the topics for the Daily roll call's rounds. Which women belong to each is worked out from
// Wikidata by scripts/her-name/build.mjs and shipped in data/women.json; this file only names them, so the Worker
// can use it without the data. To add one: add it here and its query in scripts/her-name/queries.mjs, then rebuild.

export interface Category {
  id: string;
  title: string;
  /** Categories in the same group overlap a lot (Singers, Pop singers), so a day never has two of them. */
  group?: string;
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
  { id: "models", title: "Models", field: true },
  { id: "dancers", title: "Dancers", field: true },
  { id: "composers", title: "Composers", group: "music", retired: true },
  { id: "instrumentalists", title: "Musicians who play an instrument", group: "music" },
  { id: "broadcasters", title: "TV and radio hosts", field: true, group: "media" },
  { id: "law", title: "Lawyers and judges", field: true, group: "politics" },
  { id: "business", title: "Businesswomen", field: true },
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
  { id: "born-1940-1969", title: "Born 1940–1969", group: "era" },
  { id: "born-1990-later", title: "Born in 1990 or later", group: "era" },
  { id: "died-before-40", title: "Died before 40", group: "lifespan" },
  { id: "lived-to-90", title: "Lived to 90 or older", group: "lifespan" },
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
  // Small lists
  { id: "us-first-ladies", title: "US first ladies", group: "royals" },
  { id: "oscar-actresses", title: "Oscar-winning actresses", group: "film", note: "Best Actress or Best Supporting Actress." },
];

/**
 * What goes before a category's title when it's played: "Name women who are" + "Scientists", but "Name women who" +
 * "Died before 40" for titles that start with what they did.
 */
export function promptLead(c: Category): string {
  return /^(Born|Died|Lived|Married)\b/.test(c.title) ? "Name women who" : "Name women who are";
}

export function getCategory(id: string): Category | undefined {
  return CATEGORIES.find((c) => c.id === id);
}
