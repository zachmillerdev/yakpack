// The categories this browser has played lately (in rooms and the Daily), oldest first, kept so a new room's game picks
// others: each phone sends its list when it joins (see roomCategories).
import { SEEN_MAX } from "../settings";

const KEY = "her-name:seen";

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
    localStorage.setItem(KEY, JSON.stringify([...loadSeen().filter((s) => s !== id), id].slice(-SEEN_MAX)));
  } catch {
    // Storage is off: new rooms just won't know.
  }
}
