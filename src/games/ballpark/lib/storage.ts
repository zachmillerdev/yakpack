// Small things Ballpark remembers in this browser. Storage can be blocked, so every access is guarded.

const NAME_KEY = "ballpark:name";
const ROOMS_KEY = "ballpark:rooms";
const BEST_KEY = "ballpark:best";

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Blocked storage: the game still works, it just won't remember.
  }
}

export const loadName = (): string => read(NAME_KEY, "");
export const saveName = (name: string): void => write(NAME_KEY, name);

/** The secret that lets this browser reconnect to a room as the same player. */
export interface RoomTicket {
  name: string;
  token: string;
}

export function loadTicket(code: string): RoomTicket | null {
  return read<Record<string, RoomTicket>>(ROOMS_KEY, {})[code] ?? null;
}

export function saveTicket(code: string, ticket: RoomTicket): void {
  const all = read<Record<string, RoomTicket>>(ROOMS_KEY, {});
  // Keep only a handful of recent rooms.
  const recent = Object.fromEntries(Object.entries(all).slice(-4));
  write(ROOMS_KEY, { ...recent, [code]: ticket });
}

export function forgetTicket(code: string): void {
  const all = read<Record<string, RoomTicket>>(ROOMS_KEY, {});
  delete all[code];
  write(ROOMS_KEY, all);
}

/** Best practice average, per game length. */
export function loadBest(rounds: number): number | null {
  return read<Record<string, number>>(BEST_KEY, {})[rounds] ?? null;
}

export function saveBest(rounds: number, average: number): boolean {
  const all = read<Record<string, number>>(BEST_KEY, {});
  if (all[rounds] != null && all[rounds] >= average) return false;
  write(BEST_KEY, { ...all, [rounds]: average });
  return true;
}
