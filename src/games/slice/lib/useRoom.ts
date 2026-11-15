// Slice's room connection: the shared room socket (src/lib/rooms), with Slice's messages.
import { ticketStore } from "../../../lib/rooms/tickets";
import { useRoomSocket, type RoomConnection } from "../../../lib/rooms/useRoomSocket";
import type { ClientMessage, JoinError, RoomView } from "../protocol";

export { useNow } from "../../../lib/rooms/useRoomSocket";

/** The secrets that let this browser reconnect to Slice rooms as the same player. */
export const tickets = ticketStore("slice:rooms");

/** A room by its code, or with `daily` (a day like "2026-11-15"), your own room for that day's pie. */
export function useRoom(code: string, name: string, daily?: string): RoomConnection<RoomView, ClientMessage, JoinError> {
  return useRoomSocket<RoomView, ClientMessage, JoinError>({
    code: daily ? `pie:${daily}` : code,
    name,
    path: daily ? `/api/slice/daily/${daily}/ws` : `/api/slice/rooms/${code}/ws`,
    tickets,
    // A tap made while offline only counts if it's still the same turn of the same category.
    screenKey: (room) => `${room.phase}:${room.round}:${room.turn}:${room.log.length}`,
  });
}
