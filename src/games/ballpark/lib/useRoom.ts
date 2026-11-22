// Ballpark's room connection: the shared room socket (src/lib/rooms), with Ballpark's messages.
import { useRoomSocket, type RoomConnection } from "../../../lib/rooms/useRoomSocket";
import type { ClientMessage, JoinError, RoomView } from "../protocol";
import { tickets } from "./storage";
import type { TicketStore } from "../../../lib/rooms/tickets";

export { useNow, type ConnectionStatus } from "../../../lib/rooms/useRoomSocket";

/**
 * Connects to a Ballpark room by its code, or with `daily` (a day like "2026-11-15"), your own room for that day's
 * Daily, and keeps the latest room state. See useRoomSocket for how it handles drops.
 */
export function useRoom(code: string, name: string, daily?: string): RoomConnection<RoomView, ClientMessage, JoinError> {
  return useRoomSocket<RoomView, ClientMessage, JoinError>({
    code: daily ? `day:${daily}` : code,
    name,
    path: daily ? `/api/ballpark/daily/${daily}/ws` : `/api/ballpark/rooms/${code}/ws`,
    tickets,
    screenKey: (room) => `${room.phase}:${room.round}`,
  });
}

/** A TV has nothing to reconnect as: it just connects again as a TV. */
const noTickets: TicketStore = { load: () => null, save: () => {}, forget: () => {} };

/** A TV showing a room (see Tv.tsx): every update, as nobody in particular (`you` is empty). */
export function useRoomScreen(code: string): RoomConnection<RoomView, ClientMessage, JoinError> {
  return useRoomSocket<RoomView, ClientMessage, JoinError>({
    code,
    name: "",
    path: `/api/ballpark/rooms/${code}/ws`,
    tickets: noTickets,
    screenKey: () => "",
    screen: true,
  });
}
