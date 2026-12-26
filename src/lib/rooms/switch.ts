// Switching a room to another game: the host picks a game in the lobby, and the room's server opens a room for it
// (with the same code if it's free there) and moves everyone, phones and TVs, over (worker/room-codes.ts).
import { ROOM_GAMES, type RoomGameSlug } from "../../games/list";

/** A game a room can move to: any with rooms (each has a TV screen too, see /tv). */
export type SwitchGame = RoomGameSlug;

export function isSwitchGame(game: unknown): game is SwitchGame {
  return ROOM_GAMES.some((g) => g.slug === game);
}

/** Sent to everyone in a room once the host has moved it to another game: go to that game's room, with this code. */
export interface MovedMessage {
  type: "moved";
  game: SwitchGame;
  code: string;
  /** Who switched (the host's name), to say so in the new room. */
  by: string;
}

/** The host's message: move the room to this game. */
export interface SwitchGameMessage {
  type: "switchGame";
  game: SwitchGame;
}
