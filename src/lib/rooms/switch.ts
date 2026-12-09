// Switching a room to another game: the host picks a game in the lobby, and the room's server opens a room for it
// (with the same code if it's free there) and moves everyone, phones and TVs, over (worker/room-codes.ts).

/**
 * The games a room can switch between (every game with rooms), in Yak Pack's order. `tv`: it has a TV screen (/tv).
 * While a TV's showing the room, it can only switch to those.
 */
export const SWITCH_GAMES = [
  { id: "slice", name: "Slice", tv: true },
  { id: "ballpark", name: "Ballpark", tv: true },
  { id: "dibs", name: "Dibs", tv: true },
  { id: "betcha", name: "Betcha", tv: true },
  { id: "wildcard", name: "Wildcard", tv: true },
  { id: "offside", name: "Offside", tv: true },
] as const;

export type SwitchGame = (typeof SWITCH_GAMES)[number]["id"];

export function isSwitchGame(game: unknown): game is SwitchGame {
  return SWITCH_GAMES.some((g) => g.id === game);
}

/** Whether a room can switch to `game`: any game with rooms, but with a TV showing it, only one with a TV screen. */
export function canSwitchTo(game: unknown, withTv: boolean): game is SwitchGame {
  return SWITCH_GAMES.some((g) => g.id === game && (g.tv || !withTv));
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
