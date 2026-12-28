// Betcha's room connection: the shared room socket (src/lib/rooms), with Betcha's messages.
import { ticketStore, type TicketStore } from "../../../lib/rooms/tickets";
import { predictShared } from "../../../lib/rooms/predict";
import { useRoomSocket, type RoomConnection } from "../../../lib/rooms/useRoomSocket";
import type { ClientMessage, JoinError, RoomView } from "../protocol";

export { useNow } from "../../../lib/rooms/useRoomSocket";

/** The secrets that let this browser reconnect to Betcha rooms as the same player. */
export const tickets = ticketStore("betcha:rooms");

/** What you do shows at once (see predict.ts): a bid, a bet, the judge's calls, and everything in the lobby. */
function predict(room: RoomView, msg: ClientMessage, you: string): RoomView {
  const fo = room.faceoff;
  switch (msg.type) {
    case "bid":
      if (room.phase !== "bidding" || fo?.turn !== you) return room;
      return { ...room, faceoff: { ...fo, bid: { by: you, n: msg.n }, turn: fo.a === you ? fo.b : fo.a } };
    case "bet":
      if (room.phase !== "betting" || !fo || fo.bets.some((b) => b.playerId === you)) return room;
      return { ...room, faceoff: { ...fo, bets: [...fo.bets, { playerId: you, makes: msg.makes }] } };
    case "mark":
      if (!fo || fo.marks[msg.index] === msg.counts || (room.phase === "naming" && fo.marks[msg.index] !== null)) return room;
      return { ...room, faceoff: { ...fo, marks: fo.marks.map((m, i) => (i === msg.index ? msg.counts : m)) } };
    default:
      return predictShared(room, msg, you);
  }
}

/** A room by its code. */
export function useRoom(code: string, name: string): RoomConnection<RoomView, ClientMessage, JoinError> {
  return useRoomSocket<RoomView, ClientMessage, JoinError>({
    code,
    name,
    path: `/api/betcha/rooms/${code}/ws`,
    tickets,
    screenKey: (room) => `${room.phase}:${room.faceoff?.index ?? -1}`,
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
    path: `/api/betcha/rooms/${code}/ws`,
    tickets: noTickets,
    screenKey: () => "",
    screen: true,
  });
}
