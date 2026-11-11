// The secret that lets a browser reconnect to a room as the same player, kept per game in localStorage.
// Storage can be blocked, so every access is guarded.

export interface RoomTicket {
  name: string;
  token: string;
}

export interface TicketStore {
  load(code: string): RoomTicket | null;
  save(code: string, ticket: RoomTicket): void;
  forget(code: string): void;
}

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

/** Tickets for one game's rooms, stored under `key` (like "ballpark:rooms"). */
export function ticketStore(key: string): TicketStore {
  return {
    load: (code) => read<Record<string, RoomTicket>>(key, {})[code] ?? null,
    save: (code, ticket) => {
      const all = read<Record<string, RoomTicket>>(key, {});
      // Keep only a handful of recent rooms.
      const recent = Object.fromEntries(Object.entries(all).slice(-4));
      write(key, { ...recent, [code]: ticket });
    },
    forget: (code) => {
      const all = read<Record<string, RoomTicket>>(key, {});
      delete all[code];
      write(key, all);
    },
  };
}

/** The name you last played under, shared by every game. */
const NAME_KEY = "ballpark:name";
export const loadName = (): string => read(NAME_KEY, "");
export const saveName = (name: string): void => write(NAME_KEY, name);
