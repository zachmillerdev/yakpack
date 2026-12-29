import type { RoomGameSlug } from "../../games/list";
import { ensureSession } from "../session";

/** Makes a room and gives its code. If it can't, throws an Error whose message is for the player. */
export async function newRoom(game: RoomGameSlug): Promise<string> {
  // Joining it needs a session: get that meanwhile, as making a room takes a moment (about a second).
  void ensureSession();
  const res = await fetch(`/api/${game}/rooms`, { method: "POST", credentials: "same-origin" }).catch(() => null);
  if (res?.status === 429) throw new Error("You've created several rooms in the last minute. Wait a moment and try again.");
  const made = res?.ok ? ((await res.json().catch(() => null)) as { code: string } | null) : null;
  if (!made) throw new Error("Couldn't create a room right now. Try again in a moment.");
  return made.code;
}
