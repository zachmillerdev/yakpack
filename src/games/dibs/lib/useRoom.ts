// Dibs' room connection: the shared room socket (src/lib/rooms), with Dibs' messages.
import { ticketStore, type TicketStore } from "../../../lib/rooms/tickets";
import { predictShared } from "../../../lib/rooms/predict";
import { useRoomSocket, type RoomConnection } from "../../../lib/rooms/useRoomSocket";
import { type ClaimResult, type ClientMessage, findersOf, type JoinError, type RoomView } from "../protocol";

export { useNow } from "../../../lib/rooms/useRoomSocket";

/** The secrets that let this browser reconnect to Dibs rooms as the same player. */
export const tickets = ticketStore("dibs:rooms");

/** What you do shows at once (see predict.ts): your words, the reveal's controls, and everything in the lobby. */
function predict(room: RoomView, msg: ClientMessage, you: string): RoomView {
  switch (msg.type) {
    case "claim": {
      const { grid } = room;
      const { word } = msg;
      if (room.phase !== "playing" || !grid) return room;
      const claim = room.claims.find((c) => c.word === word);
      if (claim) {
        if (room.settings.mode !== "share" || findersOf(claim).includes(you)) return room;
        return { ...room, claims: room.claims.map((c) => (c === claim ? { ...c, also: [...(c.also ?? []), you] } : c)) };
      }
      // (Nobody sees points until the round's over.)
      const mine = { word, by: you, points: 0, theme: grid.themeWords.includes(word), hidden: word === grid.hidden };
      return { ...room, claims: [mine, ...room.claims] };
    }
    case "skipReveal":
      return room.revealSkipped ? room : { ...room, revealSkipped: true };
    case "revealSpeed":
      return room.revealFast === msg.fast ? room : { ...room, revealFast: msg.fast };
    default:
      return predictShared(room, msg, you);
  }
}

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
    predict,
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
