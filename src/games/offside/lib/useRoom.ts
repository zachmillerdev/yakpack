// Offside's room connection: the shared room socket (src/lib/rooms), with Offside's messages.
import { ticketStore, type TicketStore } from "../../../lib/rooms/tickets";
import { answered, predictShared } from "../../../lib/rooms/predict";
import { useRoomSocket, type RoomConnection } from "../../../lib/rooms/useRoomSocket";
import type { ClientMessage, JoinError, RoomView } from "../protocol";

export { useNow } from "../../../lib/rooms/useRoomSocket";

/** The secrets that let this browser reconnect to Offside rooms as the same player. */
export const tickets = ticketStore("offside:rooms");

/** What you do shows at once (see predict.ts): your answer, and everything in the lobby. */
function predict(room: RoomView, msg: ClientMessage, you: string): RoomView {
  if (msg.type !== "answer") return predictShared(room, msg, you);
  if (room.phase !== "question" || room.players.some((p) => p.id === you && p.answered)) return room;
  return { ...room, players: answered(room.players, you) };
}

/** A room by its code. */
export function useRoom(code: string, name: string): RoomConnection<RoomView, ClientMessage, JoinError> {
  return useRoomSocket<RoomView, ClientMessage, JoinError>({
    code,
    name,
    path: `/api/offside/rooms/${code}/ws`,
    tickets,
    screenKey: (room) => `${room.phase}:${room.index}`,
    predict,
  });
}

/** A TV has nothing to reconnect as: it just connects again as a TV. */
const noTickets: TicketStore = { load: () => null, save: () => {}, forget: () => {} };

/** A TV showing a room (see Tv.tsx): every update, as nobody in particular (`you` is empty). */
export function useRoomScreen(code: string): RoomConnection<RoomView, ClientMessage, JoinError> {
  return useRoomSocket<RoomView, ClientMessage, JoinError>({
    code,
    name: "",
    path: `/api/offside/rooms/${code}/ws`,
    tickets: noTickets,
    screenKey: () => "",
    screen: true,
  });
}
