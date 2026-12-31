// Her name's categories: the topics for the Daily roll call's rounds. Which women belong to each is worked out from
// Wikidata by scripts/her-name/build.mjs and shipped in data/women.json; this file only names them, so the Worker
// can use it without the data. To add one: add it here and its query in scripts/her-name/queries.mjs (or its rule in
// derived.mjs, for one worked out from the list itself), then rebuild.

export interface Category {
  id: string;
  title: string;
  /** The title for one woman, for a round's prompt ("Name a woman who is" + "A scientist"), when it isn't the title itself. */
  one?: string;
  /**
   * Categories in the same group overlap a lot (Singers, Pop singers), so a day never has two of them. A mix of two
   * (American singers) is in both their groups.
   */
  group?: string | string[];
  /** Shown under the title, only when a sensible guess would be turned down without it (singers aren't Artists). Not to say more counts than you'd think: a wrong guess costs nothing. One short sentence; never names an answer or says where to look. */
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
  { id: "politicians", title: "Politicians", one: "A politician", field: true, group: "politics" },
  { id: "actresses", title: "Actresses", one: "An actress", field: true, group: "film" },
  { id: "singers", title: "Singers", one: "A singer", field: true, group: "music" },
  { id: "pop-singers", title: "Pop singers", one: "A pop singer", group: "music" },
  { id: "writers", title: "Writers", one: "A writer", field: true, group: "writing" },
  { id: "poets", title: "Poets", one: "A poet", group: "writing" },
  { id: "screenwriters", title: "Screenwriters", one: "A screenwriter", group: "film", retired: true },
  { id: "scientists", title: "Scientists", one: "A scientist", field: true, group: "science" },
  { id: "medicine", title: "Doctors and nurses", one: "A doctor or nurse", field: true, group: "science" },
  { id: "thinkers", title: "Thinkers", one: "A thinker", retired: true, note: "Philosophers, economists, historians and psychologists." },
  { id: "artists", title: "Artists", one: "An artist", field: true, note: "Painters, sculptors, photographers and illustrators." },
  { id: "film-directors", title: "Film directors", one: "A film director", field: true, group: "film" },
  { id: "journalists", title: "Journalists", one: "A journalist", field: true, group: "media" },
  { id: "comedians", title: "Comedians", one: "A comedian", field: true },
  { id: "models", title: "Models", one: "A model", field: true, group: "models" },
  { id: "dancers", title: "Dancers", one: "A dancer", field: true },
  { id: "composers", title: "Composers", one: "A composer", group: "music", retired: true },
  { id: "instrumentalists", title: "Musicians who play an instrument", one: "A musician who plays an instrument", group: "music" },
  { id: "broadcasters", title: "TV and radio hosts", one: "A TV or radio host", field: true, group: "media" },
  { id: "law", title: "Lawyers and judges", one: "A lawyer or judge", field: true, group: "politics" },
  { id: "business", title: "Businesswomen", one: "A businesswoman", field: true, group: "business" },
  // Public life
  { id: "activists", title: "Activists", one: "An activist", field: true },
  { id: "royalty", title: "Royalty", group: "royals" },
  {
    id: "leaders-spouses",
    title: "Married to a world leader",
    group: "royals",
  },
  // Sports
  { id: "athletes", title: "Athletes", one: "An athlete", field: true, group: "sport" },
  { id: "tennis", title: "Tennis players", one: "A tennis player", group: "sport" },
  { id: "soccer", title: "Soccer players", one: "A soccer player", group: "sport" },
  { id: "swimmers", title: "Swimmers", one: "A swimmer", group: "sport" },
  { id: "track", title: "Track and field athletes", one: "A track and field athlete", group: "sport" },
  {
    id: "team-sports",
    title: "Team sport players",
    one: "A team sport player",
    group: "sport",
  },
  { id: "winter-sports", title: "Winter sport athletes", one: "A winter sport athlete", group: "sport" },
  { id: "gymnastics-skating", title: "Gymnasts and figure skaters", one: "A gymnast or figure skater", group: "sport" },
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
  { id: "korean", title: "Korean", group: "asia" },
  { id: "born-in-africa", title: "Born in Africa" },
  { id: "born-in-south-america", title: "Born in South America", group: "americas" },
  // Names
  { id: "one-name", title: "Known by one name", group: "names" },
  { id: "matching-initials", title: "Matching initials", group: "names" },
  { id: "three-names", title: "A three-part name", group: "names" },
  { id: "hyphenated-surnames", title: "A hyphenated last name", group: "names" },
  { id: "word-first-names", title: "First name is also a word", group: "names" },
  { id: "job-surnames", title: "Last name is a job", group: "names" },
  { id: "place-names", title: "A place in her name", group: "names" },
  { id: "color-names", title: "A color in her name", group: "names" },
  { id: "president-surnames", title: "Shares a last name with a US president", group: "names" },
  { id: "palindrome-first-names", title: "First name is the same backwards", group: "names" },
  { id: "named-jennifer", title: "Named Jennifer", group: "names" },
  { id: "named-katherine", title: "Named Kate or Katherine", group: "names", note: "Any form counts, like Cathy, Kathleen or Caitlin." },
  { id: "mc-o-surnames", title: "Last name starts with Mc or O'", group: "names" },
  { id: "mens-names", title: "First name is often a man's", group: "names" },
  ...LETTERS.map((l) => ({
    id: `letter-${l.toLowerCase()}`,
    title: `First name starts with ${l}`,
    group: "names",
  })),
  // Mixes
  { id: "actress-singers", title: "Actresses who also sing", one: "An actress who also sings", group: ["film", "music"] },
  // Too close to Models and to Musicians who play an instrument.
  { id: "actress-models", title: "Actresses who also model", one: "An actress who also models", group: ["film", "models"], retired: true },
  {
    id: "singer-instrumentalists",
    title: "Singers who play an instrument",
    one: "A singer who plays an instrument",
    group: "music",
    retired: true,
  },
  { id: "british-actresses", title: "British actresses", one: "A British actress", group: ["film", "europe"] },
  { id: "american-singers", title: "American singers", one: "An American singer", group: ["music", "americas"] },
  { id: "american-athletes", title: "American athletes", one: "An American athlete", group: ["sport", "americas"] },
  { id: "royalty-before-1800", title: "Royalty born before 1800", group: ["royals", "era"] },
  { id: "actresses-1990-later", title: "Actresses born in 1990 or later", one: "An actress born in 1990 or later", group: ["film", "era"] },
  { id: "singers-1990-later", title: "Singers born in 1990 or later", one: "A singer born in 1990 or later", group: ["music", "era"] },
  { id: "american-pop-singers", title: "American pop singers", one: "An American pop singer", group: ["music", "americas"] },
  { id: "american-businesswomen", title: "American businesswomen", one: "An American businesswoman", group: ["business", "americas"] },
  { id: "american-politicians", title: "American politicians", one: "An American politician", group: ["politics", "americas"] },
  { id: "models-1990-later", title: "Models born in 1990 or later", one: "A model born in 1990 or later", group: ["models", "era"] },
  // Small lists
  { id: "us-first-ladies", title: "US first ladies", one: "A US first lady", group: "royals" },
  {
    id: "oscar-actresses",
    title: "Oscar-winning actresses",
    one: "An Oscar-winning actress",
    group: "film",
  },
  {
    id: "oscar-nominees",
    title: "Oscar-nominated actresses",
    one: "An Oscar-nominated actress",
    group: "film",
  },
  { id: "grammy-winners", title: "Grammy winners", one: "A Grammy winner", group: "music" },
  { id: "rappers", title: "Rappers", one: "A rapper", group: "music" },
  // From Wikipedia's lists too, but by fame: the best known come to mind first for these anyway.
  { id: "child-stars", title: "Was a child star", group: "film" },
  {
    id: "number-ones",
    title: "Had a US number one song",
    group: "music",
    note: "Under her own name, not a group's.",
  },
  { id: "girl-groups", title: "Been in a girl group", group: "music" },
  { id: "billionaires", title: "Billionaires", one: "A billionaire", group: "business" },
  {
    id: "ran-for-president",
    title: "Ran for US president or vice president",
    group: "politics",
  },
  // On screen, and honors: from Wikipedia's lists and casts (scripts/her-name/lists.mjs). These, Grammy winners, Rappers
  // and the last three names have points of their own: how easily each woman comes to mind there (grade.mjs).
  { id: "marvel", title: "Been in a Marvel movie", group: "film" },
  { id: "star-wars", title: "Been in a Star Wars movie", group: "film" },
  { id: "harry-potter", title: "Been in a Harry Potter movie", group: "film" },
  { id: "bond", title: "Been in a James Bond movie", group: "film" },
  { id: "horror", title: "Been in a horror movie", group: "film" },
  { id: "christmas", title: "Been in a Christmas movie", group: "film" },
  { id: "disney", title: "Voiced a Disney or Pixar character", group: "film", note: "In an animated movie." },
  { id: "snl", title: "Been on Saturday Night Live", group: "tv" },
  { id: "simpsons", title: "Been on The Simpsons", group: "tv" },
  { id: "sesame-street", title: "Been on Sesame Street", group: "tv" },
  { id: "dwts", title: "Competed on Dancing with the Stars", group: "tv" },
  { id: "hot-ones", title: "Been on Hot Ones", group: "tv" },
  { id: "friends", title: "Been on Friends", group: "tv" },
  { id: "horror-story", title: "Been on American Horror Story", group: "tv" },
  { id: "white-lotus", title: "Been on The White Lotus", group: "tv" },
  { id: "the-office", title: "Been on The Office", group: "tv", note: "The American one." },
  { id: "black-mirror", title: "Been on Black Mirror", group: "tv" },
  { id: "game-of-thrones", title: "Been on Game of Thrones", group: "tv" },
  { id: "batman", title: "Been in a Batman movie", group: "film" },
  { id: "tarantino", title: "Been in a Tarantino movie", group: "film" },
  { id: "halftime", title: "Performed at a Super Bowl halftime show", group: "music" },
  { id: "time-cover", title: "Been on the cover of Time magazine", group: "honors" },
  { id: "walk-of-fame", title: "Has a star on the Hollywood Walk of Fame", group: "honors" },
  { id: "married-actor", title: "Married to an actor", group: "married" },
];

/**
 * What a round asks for, in two parts: "Name a woman who is" + "A scientist", but "Name a woman who" + "Died before 40"
 * for titles that start with what she did, "Name a woman whose" + "First name starts with M", and "Name a woman with" +
 * "Matching initials" or "A three-part name".
 */
export function promptOf(c: Category): { lead: string; title: string } {
  return { lead: leadOf(c), title: c.one ?? c.title };
}

function leadOf(c: Category): string {
  if (/^Born\b/.test(c.title)) return "Name a woman who was";
  if (/^Married\b/.test(c.title)) return "Name a woman who has been";
  if (/^(Been|Voiced|Competed|Performed)\b/.test(c.title)) return "Name a woman who has";
  if (/^(Died|Lived|Was|Has|Had|Ran|Shares)\b/.test(c.title)) return "Name a woman who";
  if (/^(First|Last) name\b/.test(c.title)) return "Name a woman whose";
  if (/^(Matching|A )/.test(c.title)) return "Name a woman with";
  return "Name a woman who is";
}

export function getCategory(id: string): Category | undefined {
  return CATEGORIES.find((c) => c.id === id);
}

const LETTER = "letter";
/** The first-name letters are one item in a room's game, like in the Daily. */
const itemOf = (id: string) => (id.startsWith(`${LETTER}-`) ? LETTER : id);
const groupsOf = (id: string): string[] => [getCategory(id)?.group ?? []].flat();

/**
 * A room's categories for a game of `count` rounds: ones its players haven't seen lately (`asked`, oldest first), or else
 * the ones seen longest ago. Never the same one twice or two first letters, and two from one group (Singers, Pop singers)
 * only once there's nothing else. `random` is for tests.
 */
export function roomCategories(count: number, asked: readonly string[], random: () => number = Math.random): string[] {
  const live = CATEGORIES.filter((c) => !c.retired).map((c) => c.id);
  const pick = <T>(xs: T[]) => xs[Math.floor(random() * xs.length)]!;
  const age = (id: string) => asked.lastIndexOf(id);
  /** The ones seen longest ago (never comes first), by `ageOf`. */
  const oldest = (ids: string[], ageOf: (id: string) => number) => {
    const first = Math.min(...ids.map(ageOf));
    return ids.filter((id) => ageOf(id) === first);
  };
  const letters = live.filter((id) => itemOf(id) === LETTER);
  const lastLetter = Math.max(...letters.map(age));
  const items = [...new Set(live.map(itemOf))];
  const itemGroups = (item: string) => groupsOf(item === LETTER ? letters[0]! : item);
  const picked: string[] = [];
  const used = new Set<string>();
  const groups = new Set<string>();
  while (picked.length < count) {
    const left = items.filter((item) => !used.has(item));
    const free = left.filter((item) => !itemGroups(item).some((g) => groups.has(g)));
    const item = pick(oldest(free.length ? free : left, (i) => (i === LETTER ? lastLetter : age(i))));
    used.add(item);
    for (const g of itemGroups(item)) groups.add(g);
    picked.push(item === LETTER ? pick(oldest(letters, age)) : item);
  }
  return picked;
}
