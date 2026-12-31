import { TIERS } from "../settings";
import { normalizeName, type Woman, type Women } from "../women";

const AZ = new Intl.Collator("en", { sensitivity: "base" });

/** Everyone who counts in a category, grouped by what she scores there (fewest points first), A to Z in each. */
export function answersIn(women: Women, category: string): Woman[][] {
  const groups: Woman[][] = TIERS.map(() => []);
  for (const rank of women.categories.get(category) ?? []) {
    const w = women.all[rank];
    groups[women.tierIn(category, w)].push(w);
  }
  for (const g of groups) g.sort((a, b) => AZ.compare(a.name, b.name));
  return groups;
}

/**
 * The answers a search finds, in the same groups: names with what's typed anywhere in them, or, if there are none, the
 * woman it would mean in the game (another name of hers, or a typo).
 */
export function searchAnswers(women: Women, groups: Woman[][], typed: string): Woman[][] {
  const q = normalizeName(typed);
  if (!q) return groups;
  const found = groups.map((g) => g.filter((w) => normalizeName(w.name).includes(q)));
  if (found.some((g) => g.length)) return found;
  const meant = women.find(typed);
  return groups.map((g) => (meant && g.includes(meant) ? [meant] : []));
}
