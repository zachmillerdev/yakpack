// Slice's room connection: the shared room socket (src/lib/rooms), with Slice's messages.
import { ticketStore } from "../../../lib/rooms/tickets";
import { useRoomSocket, type RoomConnection } from "../../../lib/rooms/useRoomSocket";
import type { ClientMessage, JoinError, RoomView } from "../protocol";

export { useNow } from "../../../lib/rooms/useRoomSocket";

/** The secrets that let this browser reconnect to Slice rooms as the same player. */
export const tickets = ticketStore("slice:rooms");

export function useRoom(code: string, name: string): RoomConnection<RoomView, ClientMessage, JoinError> {
  return useRoomSocket<RoomView, ClientMessage, JoinError>({
    code,
    name,
    path: `/api/slice/rooms/${code}/ws`,
    tickets,
    // A tap made while offline only counts if it's still the same turn of the same category.
    screenKey: (room) => `${room.phase}:${room.round}:${room.turn}:${room.log.length}`,
  });
}
