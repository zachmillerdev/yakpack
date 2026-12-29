import { useEffect } from "react";
import type { RoomGameSlug } from "../../games/list";
import { ensureSession } from "../session";
import { withTimeout } from "../timeout";

/** A code got ready for a room that might be made on this page (useReadyRoom). Any game can use it. */
let ready: Promise<string | null> | null = null;

const askForCode = (): Promise<string | null> =>
  withTimeout((signal) => fetch("/api/rooms/ready", { method: "POST", credentials: "same-origin", signal }))
    .then((res) => (res.ok ? (res.json() as Promise<{ code: string }>) : null))
    .then((made) => made?.code ?? null)
    .catch(() => null);

/**
 * On a page with a button that makes a room: gets a code ready for it, as the first use of a code is slow (docs/rooms.md).
 * It doesn't make the room, or matter if it fails.
 */
export function useReadyRoom(): void {
  useEffect(() => {
    ready ??= askForCode();
  }, []);
}

/** Makes a room and gives its code. If it can't, throws an Error whose message is for the player. */
export async function newRoom(game: RoomGameSlug): Promise<string> {
  // Joining it needs a session: get that meanwhile.
  void ensureSession();
  // (One that's still on its way is most of the wait done already.)
  const code = await ready;
  ready = null;
  const query = code ? `?code=${code}` : "";
  const res = await fetch(`/api/${game}/rooms${query}`, { method: "POST", credentials: "same-origin" }).catch(() => null);
  if (res?.status === 429) throw new Error("You've created several rooms in the last minute. Wait a moment and try again.");
  const made = res?.ok ? ((await res.json().catch(() => null)) as { code: string } | null) : null;
  if (!made) throw new Error("Couldn't create a room right now. Try again in a moment.");
  return made.code;
}
