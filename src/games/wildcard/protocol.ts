// Messages between a Wildcard player's browser and the room server (with friends), over a WebSocket. Shared by both
// sides. The animal list is only in the browser, so each phone judges its own answers and sends the animal that
// counted with its points; the room keeps them hidden until everyone's in, then reveals them.
import type { MovedMessage, SwitchGameMessage } from "../../lib/rooms/switch";
export { PING, PONG } from "../../lib/rooms/heartbeat";
export { CODE_ALPHABET, CODE_LENGTH, CODE_PATTERN, NAME_MAX_LENGTH, cleanName } from "../ballpark/protocol";
import type { ANSWER_SECONDS, ROUND_COUNTS, Suit } from "./settings";

export interface Settings {
  rounds: (typeof ROUND_COUNTS)[number];
  seconds: (typeof ANSWER_SECONDS)[number];
}

/** lobby → round (everyone names an animal) → reveal (the cards flip, then the standings) → … → over. */
export type Phase = "lobby" | "round" | "reveal" | "over";

export interface PublicPlayer {
  id: string;
  name: string;
  isHost: boolean;
  connected: boolean;
  /** Points so far this game (at a reveal, with this round's in). */
  score: number;
  /** Answered this round (what stays hidden until the reveal). */
  answered: boolean;
  /** Their color (an index into PLAYER_COLORS). */
  color: number;
}

/** One player's answer to a round: the animal that counted (its Wikidata number and name) and its points. */
export interface Answer {
  playerId: string;
  animal: number | null;
  name: string | null;
  points: number;
  /** Its card's suit (missing from answers made before suits). */
  suit?: Suit;
}

/** One of the game's best answers, for the final screen. */
export interface BestAnswer extends Answer {
  category: string;
}

export interface RoomView {
  code: string;
  phase: Phase;
  settings: Settings;
  players: PublicPlayer[];
  /** Which round this is (0 first), and how many in the game. */
  index: number;
  count: number;
  /** The round's category (its id). */
  category: string | null;
  /** While answering: when time's up (null with no limit). */
  deadline: number | null;
  /** At the reveal and after the last round: everyone's answers to the round. */
  answers: Answer[];
  /** After the last round: the game's best answers, best first (up to 3). */
  best: BestAnswer[];
  gameId: string | null;
  /** How many TVs are showing the room (see /tv): with one, the TV plays the reveal and phones wait for it. */
  screens: number;
  /** The host skipped this reveal: everyone goes straight to the standings. */
  revealSkipped: boolean;
  /** The host set reveals to play fast (for everyone), until set back. */
  revealFast: boolean;
  /** A TV has finished playing this reveal: phones show the standings now, in step with it. */
  revealDone: boolean;
}

export type ClientMessage =
  | { type: "settings"; settings: Partial<Settings> } // only what changed
  | { type: "start" }
  /** The categories this browser has played lately, oldest first, so a new game here picks others (see seen.ts). */
  | { type: "seen"; ids: string[] }
  /** Your answer to this round, judged by your browser. The first that counts is locked in. */
  | { type: "answer"; animal: number; name: string; points: number; suit?: Suit }
  /** The host moves on after a reveal: the next round, or the final standings after the last one. */
  | { type: "next" }
  | { type: "playAgain" }
  | { type: "lobby" }
  | { type: "kick"; playerId: string }
  | { type: "dropScreens" }
  | SwitchGameMessage
  | { type: "rename"; name: string }
  | { type: "leave" }
  /** Host only: skip this reveal, for everyone. */
  | { type: "skipReveal" }
  /** Host only: reveals play fast, or at normal speed, from now on. */
  | { type: "revealSpeed"; fast: boolean }
  /** From a TV only: it has finished playing the reveal. */
  | { type: "revealDone" };

/** Up to 8 players' colors, bright on the green felt. Index = PublicPlayer.color. */
export const PLAYER_COLORS = ["#ffcc3d", "#ff7a9c", "#6cb8ff", "#b48cff", "#7ddc8a", "#ffa24c", "#4fd6c6", "#ff5a5a"];

export type JoinError = "no_room" | "room_full" | "game_in_progress" | "kicked";

export type ServerMessage =
  | { type: "welcome"; playerId: string; token: string }
  | { type: "state"; room: RoomView; you: string; now?: number }
  | { type: "error"; error: JoinError }
  | MovedMessage;
