// What every game's rooms have in common: codes, names, and the messages every room understands (worker/room-server.ts).
// Each game adds its own messages and views in its protocol.ts. Shared by the browser and the room server: keep it free of
// browser- or Worker-only code.
import type { SwitchGameMessage } from "./switch";

/** Room codes use letters that can't be mistaken for each other (no I, O, L). */
export const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ";
export const CODE_LENGTH = 4;
export const CODE_PATTERN = /^[A-HJKMNP-Z]{4}$/;

/** The room code in what someone typed or pasted into a code box: "kqtr", " KQTR", or the whole invite link. */
export function codeIn(text: string): string {
  const invited = /[?&]room=([a-z]{4})(?![a-z])/i.exec(text)?.[1];
  return (invited ?? text.replace(/\s/g, "").slice(0, CODE_LENGTH)).toUpperCase();
}

export const NAME_MAX_LENGTH = 8;

/** A name as rooms keep it. Empty if there'd be nothing to see. */
export function cleanName(raw: string): string {
  const name = raw
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, NAME_MAX_LENGTH)
    // An emoji cut in half at the end.
    .replace(/[\uD800-\uDBFF\u200D]+$/, "")
    .trimEnd();
  return /[\p{L}\p{N}\p{P}\p{S}]/u.test(name) ? name : "";
}

/** How many players a game with friends needs to start, unless it needs more (`minPlayers` in room-server.ts). */
export const MIN_PLAYERS = 2;

/** Why you couldn't join or were removed ("finished": a Daily you've already played). */
export type RoomJoinError = "no_room" | "room_full" | "kicked" | "finished";

/** Between games: who's ready for the next one (player ids). Someone who's away is in neither list. */
export interface ReadyCheck {
  ready: string[];
  waiting: string[];
  /** How many players the game needs to start. */
  min: number;
  /** Everyone's ready: when the 3-2-1 ends and the game starts. Null until then, and in games with a 3-2-1 of their own. */
  startsAt: number | null;
}

/**
 * After a round's answers, the standings, on a screen of their own so each fits on a phone: "next" if the host's button
 * goes on to them, "on" while they're showing, and null if there are none (a TV has them, say). The whole room moves
 * together.
 */
export type StandingsStep = "next" | "on" | null;

/** What a browser can ask of any game's room. */
export type SharedMessage =
  /** Host only: remove someone. */
  | { type: "kick"; playerId: string }
  /** Host only: disconnect every TV showing the room. */
  | { type: "dropScreens" }
  /** Host only, in the lobby: move the room to another game (switch.ts). */
  | SwitchGameMessage
  /** In the lobby: change your own name (names.ts gives one to anyone who joins without). */
  | { type: "rename"; name: string }
  /** Between games: ready for the next one, or not after all. It starts once everyone is (room-server.ts). */
  | { type: "ready"; ready: boolean }
  | { type: "leave" };
