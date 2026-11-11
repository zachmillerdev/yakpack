// Small things Ballpark remembers in this browser.
import { ticketStore } from "../../../lib/rooms/tickets";

export { loadName, saveName } from "../../../lib/rooms/tickets";

/** The secrets that let this browser reconnect to Ballpark rooms as the same player. */
export const tickets = ticketStore("ballpark:rooms");
export const loadTicket = tickets.load;
