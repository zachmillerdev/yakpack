// Slice's room connection: the shared room socket (src/lib/rooms), with Slice's messages.
import { ticketStore, type TicketStore } from "../../../lib/rooms/tickets";
import { predictShared } from "../../../lib/rooms/predict";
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
    // (Whether a guess is right is only known to the room, so it shows as being checked: Turns.tsx.)
    predict: predictShared,
  });
}

/** A TV has nothing to reconnect as: it just connects again as a TV. */
const noTickets: TicketStore = { load: () => null, save: () => {}, forget: () => {} };

/** A TV showing a room (see Tv.tsx): every update, as nobody in particular (`you` is empty). */
export function useRoomScreen(code: string): RoomConnection<RoomView, ClientMessage, JoinError> {
  return useRoomSocket<RoomView, ClientMessage, JoinError>({
    code,
    name: "",
    path: `/api/slice/rooms/${code}/ws`,
    tickets: noTickets,
    screenKey: () => "",
    screen: true,
  });
}
