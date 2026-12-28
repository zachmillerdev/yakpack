// Ballpark's room connection: the shared room socket (src/lib/rooms), with Ballpark's messages.
import { answered, predictShared } from "../../../lib/rooms/predict";
import { useRoomSocket, type RoomConnection } from "../../../lib/rooms/useRoomSocket";
import type { ClientMessage, JoinError, RoomView } from "../protocol";
import { tickets } from "./storage";
import type { TicketStore } from "../../../lib/rooms/tickets";

export { useNow, type ConnectionStatus } from "../../../lib/rooms/useRoomSocket";

/** What you do shows at once (see predict.ts): a locked-in guess, and everything in the lobby. */
function predict(room: RoomView, msg: ClientMessage, you: string): RoomView {
  if (msg.type !== "guess") return predictShared(room, msg, you);
  if (room.phase !== "question" || room.yourGuess != null) return room;
  const players = answered(room.players, you);
  // (A pick's number is worked out by the room. Until then only the pick is shown, so any number will do.)
  return "pick" in msg ? { ...room, players, yourPick: msg.pick, yourGuess: 0 } : { ...room, players, yourGuess: msg.value };
}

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
    path: `/api/ballpark/rooms/${code}/ws`,
    tickets: noTickets,
    screenKey: () => "",
    screen: true,
  });
}
