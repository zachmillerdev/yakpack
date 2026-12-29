import { useEffect } from "react";
import type { RoomGameSlug } from "../../games/list";
import { ensureSession } from "../session";
import { withTimeout } from "../timeout";

/** Codes got ready for rooms that might be made on this page (readyRoom), by game. */
const codes = new Map<RoomGameSlug, Promise<string | null>>();

const askForCode = (path: string): Promise<string | null> =>
  withTimeout((signal) => fetch(path, { method: "POST", credentials: "same-origin", signal }))
    .then((res) => (res.ok ? (res.json() as Promise<{ code: string }>) : null))
    .then((made) => made?.code ?? null)
    .catch(() => null);

/**
 * Get a code ready for a room that may be about to be made: the first use of a code is slow (docs/rooms.md). It doesn't
 * make the room, or matter if it fails.
 */
export function readyRoom(game: RoomGameSlug): void {
  if (!codes.has(game)) codes.set(game, askForCode(`/api/${game}/rooms/ready`));
}

/** On a page with a button that makes a room for `game`: has a code ready for it. */
export function useReadyRoom(game: RoomGameSlug): void {
  useEffect(() => readyRoom(game), [game]);
}

/** Get this room's code ready in every other game, for when the host's about to switch. (Looking a code up asks them all.) */
export function readySwitch(code: string): void {
  void fetch(`/api/rooms/${code}`, { credentials: "same-origin" }).catch(() => {});
}

/** Makes a room and gives its code. If it can't, throws an Error whose message is for the player. */
export async function newRoom(game: RoomGameSlug): Promise<string> {
  // Joining it needs a session: get that meanwhile.
  void ensureSession();
  // (One that's still on its way is most of the wait done already.)
  const code = await codes.get(game);
  codes.delete(game);
  const query = code ? `?code=${code}` : "";
  const res = await fetch(`/api/${game}/rooms${query}`, { method: "POST", credentials: "same-origin" }).catch(() => null);
  if (res?.status === 429) throw new Error("You've created several rooms in the last minute. Wait a moment and try again.");
  const made = res?.ok ? ((await res.json().catch(() => null)) as { code: string } | null) : null;
  if (!made) throw new Error("Couldn't create a room right now. Try again in a moment.");
  return made.code;
}
