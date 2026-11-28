// Slice's daily mode, the Daily pie, described for the shared daily code (daily.ts): 5 categories a day, of 5 different
// topics, from every category in categories.ts. The game itself runs in a one-player SliceRoom (slice-room.ts).
import { CATEGORIES, getCategory } from "../src/games/slice/categories";
import { DAILY_CATEGORIES, DAILY_GAME } from "../src/games/slice/dailySettings";
import type { DailyGame } from "../src/lib/daily/daily";

export const SLICE_DAILY: DailyGame = {
  game: DAILY_GAME,
  perDay: DAILY_CATEGORIES,
  itemIds: () => CATEGORIES.map((c) => c.id),
  title: (id) => getCategory(id)?.title ?? "A retired category",
  // A day's 5 categories are 5 different topics (not two "which country grows the most…"), and at most one is a pick
  // list of countries: they're spread over several topics, and two in one pie feels samey.
  group: (id) => {
    const c = getCategory(id);
    return c && [c.topic, ...(c.list === "country" ? ["country-list"] : [])];
  },
};
