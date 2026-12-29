// What a tap in a room will do, worked out in the browser, so the screen changes at once instead of after a trip to the
// room and back. useRoomSocket shows it until the room answers: then what the room says is what's shown, and if it said
// no, the player's told. Only what the browser can be sure of is here: whether a guess is right, or what comes next,
// waits for the room (its button shows a spinner).
//
// Each game adds its own messages in its lib/useRoom.ts. Applying one twice must do nothing the second time (the room's
// new state can arrive with it already in), and one that changes nothing must return the same `room`.
import type { ReadyCheck, SharedMessage } from "./protocol";

/** What every game's view has. */
interface SharedView {
  phase: string;
  settings: object;
  players: { id: string; name: string; connected: boolean }[];
  ready: ReadyCheck | null;
  screens: number;
}

type Predictable = SharedMessage | { type: "settings"; settings: object } | { type: "lobby" } | { type: string };

/** Someone changed the game that's about to start: everyone has to say they're ready again. */
const nobodyReady = (room: SharedView, check: ReadyCheck): ReadyCheck => ({
  ...check,
  ready: [],
  waiting: room.players.filter((p) => p.connected).map((p) => p.id),
  startsAt: null,
});

/** The room as it'll be after `msg`, for the messages every game has. Any other changes nothing. */
export function predictShared<View extends SharedView>(room: View, msg: Predictable, you: string): View {
  const m = msg as SharedMessage | { type: "settings"; settings: object } | { type: "lobby" };
  switch (m.type) {
    case "settings": {
      const now = room.settings as Record<string, unknown>;
      if (Object.entries(m.settings).every(([key, value]) => now[key] === value)) return room;
      return { ...room, settings: { ...room.settings, ...m.settings }, ready: room.ready && nobodyReady(room, room.ready) };
    }
    case "ready": {
      const check = room.ready;
      if (!check || check.ready.includes(you) === m.ready) return room;
      const without = (ids: string[]) => ids.filter((id) => id !== you);
      return {
        ...room,
        ready: m.ready
          ? { ...check, ready: [...check.ready, you], waiting: without(check.waiting) }
          : { ...check, ready: without(check.ready), waiting: [...check.waiting, you], startsAt: null },
      };
    }
    case "rename":
      if (room.players.some((p) => p.id === you && p.name === m.name)) return room;
      return { ...room, players: room.players.map((p) => (p.id === you ? { ...p, name: m.name } : p)) };
    case "kick": {
      if (!room.players.some((p) => p.id === m.playerId)) return room;
      const without = (ids: string[]) => ids.filter((id) => id !== m.playerId);
      return {
        ...room,
        players: room.players.filter((p) => p.id !== m.playerId),
        ready: room.ready && { ...room.ready, ready: without(room.ready.ready), waiting: without(room.ready.waiting) },
      };
    }
    case "dropScreens":
      return room.screens ? { ...room, screens: 0 } : room;
    case "lobby":
      return room.phase === "lobby" ? room : { ...room, phase: "lobby", ready: room.ready && nobodyReady(room, room.ready) };
    default:
      return room;
  }
}

/** Mark yourself as having answered. */
export function answered<P extends { id: string; answered: boolean }>(players: P[], you: string): P[] {
  return players.map((p) => (p.id === you ? { ...p, answered: true } : p));
}

/** Whether something you sent is still on its way, by its type ("next"). */
export const isPending = (pending: { type: string }[], type: string): boolean => pending.some((m) => m.type === type);
