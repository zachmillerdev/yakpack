// Hivemind's room connection: the shared room socket (src/lib/rooms), with Hivemind's messages.
import { ticketStore, type TicketStore } from "../../../lib/rooms/tickets";
import { answered, predictShared } from "../../../lib/rooms/predict";
import { useRoomSocket, type RoomConnection } from "../../../lib/rooms/useRoomSocket";
import type { ClientMessage, JoinError, RoomView } from "../protocol";
import { pointsOf, ruleOn } from "../rules";

export { useNow } from "../../../lib/rooms/useRoomSocket";

/** The secrets that let this browser reconnect to Hivemind rooms as the same player. */
export const tickets = ticketStore("hivemind:rooms");

/** What you do shows at once (see predict.ts): your answer, the host's rulings, and everything in the lobby. */
function predict(room: RoomView, msg: ClientMessage, you: string): RoomView {
  switch (msg.type) {
    case "answer":
      if (room.phase !== "round" || msg.index !== room.index || room.mine) return room;
      return { ...room, mine: { text: msg.text, bet: msg.bet }, players: answered(room.players, you) };
    case "rule": {
      if (room.phase !== "reveal") return room;
      const ruled = ruleOn(room.answers, msg.playerId, msg.scores);
      if (ruled === room.answers) return room;
      const change = pointsOf(ruled, msg.playerId) - pointsOf(room.answers, msg.playerId);
      return {
        ...room,
        answers: room.answers.map((a, i) => ({ ...a, scores: ruled[i]!.scores })),
        players: room.players.map((p) => (p.id === msg.playerId ? { ...p, score: p.score + change } : p)),
      };
    }
    default:
      return predictShared(room, msg, you);
  }
}

/** A room by its code. */
export function useRoom(code: string, name: string): RoomConnection<RoomView, ClientMessage, JoinError> {
  return useRoomSocket<RoomView, ClientMessage, JoinError>({
    code,
    name,
    path: `/api/hivemind/rooms/${code}/ws`,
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
    path: `/api/hivemind/rooms/${code}/ws`,
    tickets: noTickets,
    screenKey: () => "",
    screen: true,
  });
}
