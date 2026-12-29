// Switching a room to another game: the host picks a game in the lobby, and the same room, with everyone in it, is on that
// game from then on (worker/room.ts). Every screen, phones and TVs, goes to the new game's page.
import { ROOM_GAMES, type RoomGameSlug } from "../../games/list";

/** A game a room can move to: any with rooms (each has a TV screen too, see /tv). */
export type SwitchGame = RoomGameSlug;

export function isSwitchGame(game: unknown): game is SwitchGame {
  return ROOM_GAMES.some((g) => g.slug === game);
}

/** Sent to everyone once the host has switched the room's game, and to anyone on another game's page than the room's: go to this one. */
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
