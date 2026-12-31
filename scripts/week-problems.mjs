// What can be wrong with a week of dailies (check-week.mjs).
import { REPEAT_WINDOW_DAYS, daysBetween } from "../src/lib/daily/daily.ts";

/**
 * Everything wrong with the days from `first` on. `days` has the ones before it too, to look for repeats.
 * @param {{ day: string, dailies: { game: string, number: number, itemIds: string[] }[], featured: unknown }[]} days
 * @param {Record<string, import("../src/lib/daily/daily.ts").DailyGame>} games
 */
export function weekProblems(days, games, first) {
  const found = [];
  for (const { day, dailies, featured } of days.filter((d) => d.day >= first)) {
    if (!featured) found.push(`${day}: no Woman of the day`);
    for (const [slug, game] of Object.entries(games)) {
      const daily = dailies.find((d) => d.game === slug);
      const bad = (what) => found.push(`${day} ${slug}: ${what}`);
      if (!daily) {
        bad("not picked");
        continue;
      }
      const pool = (id) => game.poolId?.(id) ?? id;
      const ids = daily.itemIds;
      if (ids.length !== game.perDay) bad(`has ${ids.length} items, not ${game.perDay}`);
      if (new Set(ids.map(pool)).size < ids.length) bad("has the same thing twice");
      for (const id of ids) if (game.title(id).startsWith("A retired ")) bad(`"${id}" doesn't exist`);
      const groups = ids.flatMap((id) => game.group?.(id) ?? []);
      for (const g of new Set(groups.filter((g, i) => groups.indexOf(g) !== i))) bad(`has two of "${g}"`);

      // The nearest earlier day with each item, or with one from the same pool (Dibs' theme, Offside's kind of round).
      const window = Math.min(game.repeatWindow ?? REPEAT_WINDOW_DAYS, REPEAT_WINDOW_DAYS);
      const earlier = days
        .filter((d) => d.day < day)
        .sort((a, b) => b.day.localeCompare(a.day))
        .map((d) => ({ apart: daysBetween(d.day, day), ids: d.dailies.find((x) => x.game === slug)?.itemIds ?? [] }));
      // Whether something not used lately could have had this item's place. With few to choose from (Wildcard's name rounds),
      // the one used longest ago comes back early, as it should.
      const usedWithin = (days, same) => earlier.some((d) => d.apart <= days && d.ids.some(same));
      const couldBeFresh = (id) => {
        const others = ids.filter((other) => other !== id).flatMap((other) => game.group?.(pool(other)) ?? []);
        return game.itemIds().some((other) => {
          if (pool(other) === pool(id) || game.slot?.(other) !== game.slot?.(pool(id))) return false;
          if ([game.group?.(other) ?? []].flat().some((g) => others.includes(g))) return false;
          const family = game.family?.(other);
          if (family && usedWithin(game.familyWindow ?? 0, (used) => game.family?.(pool(used)) === family)) return false;
          return !usedWithin(window, (used) => pool(used) === pool(other));
        });
      };
      for (const id of ids) {
        // The very same pick (one Dibs grid) waits the full window, even where its pool (the theme) can come back sooner.
        const last = earlier.find(
          (d) =>
            (pool(id) !== id && d.apart <= REPEAT_WINDOW_DAYS && d.ids.includes(id)) ||
            (d.apart <= window && d.ids.some((other) => pool(other) === pool(id))),
        );
        if (last && couldBeFresh(id)) bad(`"${id}" was used ${last.apart} days before`);
      }
    }
  }
  return found;
}
