// Betcha's room connection: the shared room socket (src/lib/rooms), with Betcha's messages.
import { ticketStore, type TicketStore } from "../../../lib/rooms/tickets";
import { useRoomSocket, type RoomConnection } from "../../../lib/rooms/useRoomSocket";
import type { ClientMessage, JoinError, RoomView } from "../protocol";

export { useNow } from "../../../lib/rooms/useRoomSocket";

/** The secrets that let this browser reconnect to Betcha rooms as the same player. */
export const tickets = ticketStore("betcha:rooms");

/** A room by its code. */
export function useRoom(code: string, name: string): RoomConnection<RoomView, ClientMessage, JoinError> {
  return useRoomSocket<RoomView, ClientMessage, JoinError>({
    code,
    name,
    path: `/api/betcha/rooms/${code}/ws`,
    tickets,
    screenKey: (room) => `${room.phase}:${room.faceoff?.index ?? -1}`,
  });
}

/** A TV has nothing to reconnect as: it just connects again as a TV. */
const noTickets: TicketStore = { load: () => null, save: () => {}, forget: () => {} };

/** A TV showing a room (see Tv.tsx): every update, as nobody in particular (`you` is empty). */
export function useRoomScreen(code: string): RoomConnection<RoomView, ClientMessage, JoinError> {
  return useRoomSocket<RoomView, ClientMessage, JoinError>({
    code,
    name: "",
    path: `/api/betcha/rooms/${code}/ws`,
    tickets: noTickets,
    screenKey: () => "",
    screen: true,
  });
}
