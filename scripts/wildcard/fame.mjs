// How well known each animal is, which sets its points (TIERS in src/games/wildcard/settings.ts): a mix of how readily
// people think of it (Claude's rating, 1 to 10), its page views and how often books use its name. Page views alone
// say what people look up, not what comes to mind: more people read about binturongs than ants.
// The ratings and book counts are in known.json (made by rate.mjs), as Wikidata number → [rating, uses per billion
// words, or null if the name can't be looked up].
import { TIERS, fameOfViews } from "../../src/games/wildcard/settings.ts";
import { MIN_EASY, MIN_FAMOUS } from "./categories.mjs";

/** Lines in views a day: "known" and "famous" in the category counts. */
export const KNOWN = 5;
export const FAMOUS_VIEWS = 100;

const WEIGHTS = { rating: 0.5, views: 0.25, books: 0.25 };
// A name that means other things too (fisher, jay) is all over books: books count for at most this much above the rating.
const BOOKS_ABOVE_RATING = 2;

/**
 * Each animal's fame (1,000 to 10,000), from [{ id, views, rating, books }]; one with no rating goes by its views.
 * Views and books are first put on the ratings' scale: the 100th most read gets what the 100th highest rated has.
 */
export function mixFame(animals) {
  const rated = animals.filter((a) => a.rating != null);
  const scale = rated.map((a) => a.rating).sort((a, b) => b - a);
  const place = (key) => {
    const has = rated.filter((a) => a[key] != null).sort((a, b) => b[key] - a[key]);
    const out = new Map();
    for (let i = 0, j; i < has.length; i = j) {
      // Ties share the average of their places.
      let sum = 0;
      for (j = i; j < has.length && has[j][key] === has[i][key]; j++) sum += scale[Math.floor((j / has.length) * scale.length)];
      for (let k = i; k < j; k++) out.set(has[k].id, sum / (j - i));
    }
    return out;
  };
  const views = place("views");
  const books = place("books");
  return new Map(
    animals.map((a) => {
      if (a.rating == null) return [a.id, fameOfViews(a.views)];
      const parts = [
        [a.rating, WEIGHTS.rating],
        [views.get(a.id), WEIGHTS.views],
      ];
      if (books.has(a.id)) parts.push([Math.min(books.get(a.id), a.rating + BOOKS_ABOVE_RATING), WEIGHTS.books]);
      const score = parts.reduce((sum, [x, w]) => sum + x * w, 0) / parts.reduce((sum, [, w]) => sum + w, 0);
      return [a.id, Math.round(score * 1000)];
    }),
  );
}

/** The nth highest, or the lowest if there are fewer. */
const nth = (fames, n) => fames[Math.min(n, fames.length) - 1] ?? 0;

/**
 * A category's own tiers (the fame for Famous, Common, Rare and Exotic) from its answers' fame, if too few are easy: the
 * best known move up (see MIN_FAMOUS). Undefined if the usual tiers do.
 */
export function tiersFor(fames) {
  fames = [...fames].sort((a, b) => b - a);
  const [famous, common, rare, exotic] = TIERS.slice(0, 4).map((t) => t.minFame);
  const f = Math.min(famous, nth(fames, MIN_FAMOUS));
  const cm = Math.min(common, f, nth(fames, MIN_EASY));
  // Rare and Exotic start as far down from the new Common line as usual, in proportion (rated animals' fame starts
  // at 1,000).
  const down = (from, usual, start) =>
    Math.min(usual, Math.floor(1000 + ((Math.max(from, 1000) - 1000) * (usual - 1000)) / (start - 1000)));
  const r = Math.min(down(cm, rare, common), cm);
  const e = Math.min(down(r, exotic, rare), r);
  return f < famous || cm < common ? [f, cm, r, e] : undefined;
}
