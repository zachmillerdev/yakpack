// How a room with friends in it reads, the same everywhere it's listed.
import type { FriendsRoom } from "./types";

/** "Dee", "Dee and Kai", "Dee, Kai and Zoe", or "Dee, Kai and 3 more". */
export function friendNames({ friends }: Pick<FriendsRoom, "friends">): string {
  const names = friends.map((f) => f.name);
  if (names.length > 3) return `${names.slice(0, 2).join(", ")} and ${names.length - 2} more`;
  return names.length < 2 ? names.join() : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
}

/** "Dee", "Dee and Kai" or "Dee, Kai +3", where there's little room. */
export function shortNames({ friends }: Pick<FriendsRoom, "friends">): string {
  const names = friends.map((f) => f.name);
  return names.length > 2 ? `${names.slice(0, 2).join(", ")} +${names.length - 2}` : names.join(" and ");
}

/** "In the lobby · 3 of 8" */
export const roomStatus = ({ lobby, players, max }: Pick<FriendsRoom, "lobby" | "players" | "max">): string =>
  `${lobby ? "In the lobby" : "Playing"} · ${players} of ${max}`;
