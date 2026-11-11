// Ballpark's room connection: the shared room socket (src/lib/rooms), with Ballpark's messages.
import { useRoomSocket, type RoomConnection } from "../../../lib/rooms/useRoomSocket";
import type { ClientMessage, JoinError, RoomView } from "../protocol";
import { tickets } from "./storage";

export { useNow, type ConnectionStatus } from "../../../lib/rooms/useRoomSocket";

/** Connects to a Ballpark room and keeps the latest room state. See useRoomSocket for how it handles drops. */
export function useRoom(code: string, name: string): RoomConnection<RoomView, ClientMessage, JoinError> {
  return useRoomSocket<RoomView, ClientMessage, JoinError>({
    code,
    name,
    path: `/api/ballpark/rooms/${code}/ws`,
    tickets,
    screenKey: (room) => `${room.phase}:${room.round}`,
  });
}
