// Slice's daily mode, the Daily pie, described for the shared daily code (daily.ts): 5 categories a day, of 5 different
// topics, from every category in categories.ts. The game itself runs in a one-player SliceRoom (slice-room.ts).
//
// Every topic is as likely as any other (`weight`), so a topic with dozens of categories (an artist's top songs) doesn't
// turn up more than one with ten. And categories that feel alike across topics (a family: "Countries that grow the
// most…", "X's most-streamed songs on Spotify") come at most once every FAMILY_WINDOW + 1 days.
import { CATEGORIES, getCategory, type Category } from "../src/games/slice/categories";
import { DAILY_CATEGORIES, DAILY_GAME } from "../src/games/slice/dailySettings";
import type { DailyGame } from "../src/lib/daily/daily";

/** Days after a family is used before it can come back: 2 means at most one day in 3. */
export const FAMILY_WINDOW = 2;

/** What a category is like, whatever its topic: a ranking of countries, of states, of cities, of songs on Spotify, of films. */
export function familyOf(c: Category): string | undefined {
  if (/Spotify/.test(c.title)) return "spotify";
  if (/grossing.*films/i.test(c.title)) return "box office";
  if (c.list === "country" || /\bcountries\b/i.test(c.title)) return "countries";
  if (c.list === "state" || /\bstates\b/i.test(c.title)) return "states";
  if (c.list === "uscity" || c.list === "worldcity" || /\bcities\b/i.test(c.title)) return "cities";
  return undefined;
}

const TOPIC_SIZE = new Map<string, number>();
for (const c of CATEGORIES) TOPIC_SIZE.set(c.topic, (TOPIC_SIZE.get(c.topic) ?? 0) + 1);

export const SLICE_DAILY: DailyGame = {
  game: DAILY_GAME,
  perDay: DAILY_CATEGORIES,
  itemIds: () => CATEGORIES.map((c) => c.id),
  title: (id) => getCategory(id)?.title ?? "A retired category",
  // A day's 5 categories are 5 different topics (not two "which country grows the most…").
  group: (id) => getCategory(id)?.topic,
  weight: (id) => {
    const c = getCategory(id);
    return c ? 1 / TOPIC_SIZE.get(c.topic)! : 1;
  },
  family: (id) => {
    const c = getCategory(id);
    return c && familyOf(c);
  },
  familyWindow: FAMILY_WINDOW,
};
