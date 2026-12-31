// How well known each woman is, which orders the list and so sets her points (TIERS in src/games/her-name/settings.ts):
// mostly how readily people think of her (Claude's rating, 1 to 10), and partly her page views. Page views alone say who
// people look up this month, not who comes to mind: more people read about the star of a new show than Michelle Obama.
// The ratings are in known.json (made by rate.mjs), as Wikidata number → rating.
const WEIGHTS = { rating: 0.7, views: 0.3 };

/** How many of the most read women get a rating. The rest go by their views, below nearly everyone rated. */
export const RATED = 10_000;

/**
 * The women best known first, from the women most read first and the ratings. Views are first put on the ratings' scale:
 * the 100th most read gets what the 100th highest rated has. A tie goes to the more read; one with no rating goes by views.
 */
export function byFame(women, ratings) {
  const ratingOf = (w) => ratings[w.id];
  const scale = women.flatMap((w) => ratingOf(w) ?? []).sort((a, b) => b - a);
  return women
    .map((w, i) => {
      const views = scale[i] ?? 1;
      return { w, i, score: WEIGHTS.rating * (ratingOf(w) ?? views) + WEIGHTS.views * views };
    })
    .sort((a, b) => b.score - a.score || a.i - b.i)
    .map(({ w }) => w);
}
