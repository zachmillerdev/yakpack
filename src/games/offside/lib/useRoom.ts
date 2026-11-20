// Offside's room connection: the shared room socket (src/lib/rooms), with Offside's messages.
import { ticketStore } from "../../../lib/rooms/tickets";
import { useRoomSocket, type RoomConnection } from "../../../lib/rooms/useRoomSocket";
import type { ClientMessage, JoinError, RoomView } from "../protocol";

export { useNow } from "../../../lib/rooms/useRoomSocket";

/** The secrets that let this browser reconnect to Offside rooms as the same player. */
export const tickets = ticketStore("offside:rooms");

/** A room by its code. */
export function useRoom(code: string, name: string): RoomConnection<RoomView, ClientMessage, JoinError> {
  return useRoomSocket<RoomView, ClientMessage, JoinError>({
    code,
    name,
    path: `/api/offside/rooms/${code}/ws`,
    tickets,
    screenKey: (room) => `${room.phase}:${room.index}`,
  });
}
