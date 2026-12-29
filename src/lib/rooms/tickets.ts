// The secret that lets a browser reconnect to a room as the same player, kept in localStorage.
// Storage can be blocked, so every access is guarded.

import { cleanName } from "./protocol";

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

/** Tickets stored under `key`. */
export function ticketStore(key: string): TicketStore {
  return {
    load: (code) => read<Record<string, RoomTicket>>(key, {})[code] ?? null,
    save: (code, ticket) => {
      const all = read<Record<string, RoomTicket>>(key, {});
      // Keep only a handful of recent rooms.
      const recent = Object.fromEntries(Object.entries(all).slice(-7));
      write(key, { ...recent, [code]: ticket });
    },
    forget: (code) => {
      const all = read<Record<string, RoomTicket>>(key, {});
      delete all[code];
      write(key, all);
    },
  };
}

/** Every game's, so a player is still themselves when the room switches games. */
export const roomTickets = ticketStore("rooms");

/**
 * The room you last left in the middle of a game, under `key` (like "slice:left"), so the home screen can fill in
 * its code if you want back in. Forgotten after 30 minutes, when an empty room would be gone anyway.
 */
const LEFT_ROOM_MS = 30 * 60 * 1000;
export const rememberLeftRoom = (key: string, code: string): void => write(key, { code, at: Date.now() });
export const forgetLeftRoom = (key: string): void => write(key, null);
export function loadLeftRoom(key: string): string {
  const left = read<{ code?: string; at?: number } | null>(key, null);
  return left?.code && left.at && Date.now() - left.at < LEFT_ROOM_MS ? left.code : "";
}

/** The name you last played under, shared by every game. (Cut to fit: names could be longer once.) */
const NAME_KEY = "ballpark:name";
export const loadName = (): string => cleanName(read(NAME_KEY, ""));
export const saveName = (name: string): void => write(NAME_KEY, name);
