// Dibs' room connection: the shared room socket (src/lib/rooms), with Dibs' messages.
import { ticketStore, type TicketStore } from "../../../lib/rooms/tickets";
import { useRoomSocket, type RoomConnection } from "../../../lib/rooms/useRoomSocket";
import type { ClaimResult, ClientMessage, JoinError, RoomView } from "../protocol";

export { useNow } from "../../../lib/rooms/useRoomSocket";

/** The secrets that let this browser reconnect to Dibs rooms as the same player. */
export const tickets = ticketStore("dibs:rooms");

/** A room by its code. `onClaimed` hears how each of your words went (yours, or someone else's first). */
export function useRoom(
  code: string,
  name: string,
  onClaimed: (claim: ClaimResult) => void,
): RoomConnection<RoomView, ClientMessage, JoinError> {
  return useRoomSocket<RoomView, ClientMessage, JoinError>({
    code,
    name,
    path: `/api/dibs/rooms/${code}/ws`,
    tickets,
    screenKey: (room) => `${room.phase}:${room.grid?.letters ?? ""}`,
    onMessage: (msg) => {
      if (msg.type === "claimed") onClaimed((msg as { type: "claimed"; claim: ClaimResult }).claim);
    },
  });
}

/** A TV has nothing to reconnect as: it just connects again as a TV. */
const noTickets: TicketStore = { load: () => null, save: () => {}, forget: () => {} };

/** A TV showing a room (see Tv.tsx): every update, as nobody in particular (`you` is empty). */
export function useRoomScreen(code: string): RoomConnection<RoomView, ClientMessage, JoinError> {
  return useRoomSocket<RoomView, ClientMessage, JoinError>({
    code,
    name: "",
    path: `/api/dibs/rooms/${code}/ws`,
    tickets: noTickets,
    screenKey: () => "",
    screen: true,
  });
}
