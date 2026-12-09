// The categories this browser has played lately (in rooms and the Daily), oldest first, kept so a new room's game
// picks others: each phone sends its list when it joins (see roomCategories).

const KEY = "wildcard:seen";
/** How many are kept (the room keeps as many). */
const MAX = 120;

export function loadSeen(): string[] {
  try {
    const ids = JSON.parse(localStorage.getItem(KEY) ?? "[]") as unknown;
    return Array.isArray(ids) ? ids.filter((id): id is string => typeof id === "string") : [];
  } catch {
    return [];
  }
}

/** A category played now: it moves to the end (the newest). */
export function rememberSeen(id: string): void {
  try {
    localStorage.setItem(KEY, JSON.stringify([...loadSeen().filter((s) => s !== id), id].slice(-MAX)));
  } catch {
    // Storage is off: new rooms just won't know.
  }
}
