// The three names on the home card's name tags once you've played the day's roll call: the least famous women you
// named (the ones you'd want to show off). Kept in this browser for the day, so the card shows them straight away;
// the women list is too big to load on the home page just for this.
import type { Women } from "../women";

const KEY = "her-name:card";

/** The three least famous women among `ids` (or fewer, if you named fewer), by name. */
export function pickTagNames(women: Women, ids: number[]): string[] {
  return [...new Set(ids)]
    .map((id) => women.byId.get(id))
    .filter((w) => w != null)
    .sort((a, b) => b.rank - a.rank)
    .slice(0, 3)
    .map((w) => w.name);
}

/** The names saved for `day`, or null. */
export function loadTagNames(day: string): string[] | null {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "null") as { day: string; names: string[] } | null;
    return saved?.day === day ? saved.names : null;
  } catch {
    return null;
  }
}

export function saveTagNames(day: string, names: string[] | null): void {
  try {
    if (names) localStorage.setItem(KEY, JSON.stringify({ day, names }));
    else localStorage.removeItem(KEY);
  } catch {
    // Blocked storage: the card loads the names again next time.
  }
}
