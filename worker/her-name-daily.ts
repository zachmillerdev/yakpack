// Her name's Daily roll call, described for the shared daily code (daily.ts): 3 rounds a day, each a category from
// categories.ts, never two from the same group. Unlike Slice and Ballpark, there's no room: the browser runs the
// rounds and scores the names (the women list is too big for the Worker), then saves the result (her-name.ts).
import { CATEGORIES, getCategory } from "../src/games/her-name/categories";
import { DAILY_ROUNDS, GAME } from "../src/games/her-name/settings";
import type { DailyGame } from "../src/lib/daily/daily";

export const HER_NAME_DAILY: DailyGame = {
  game: GAME,
  perDay: DAILY_ROUNDS,
  itemIds: () => CATEGORIES.filter((c) => !c.retired).map((c) => c.id),
  title: (id) => getCategory(id)?.title ?? "A retired category",
  group: (id) => getCategory(id)?.group,
};
