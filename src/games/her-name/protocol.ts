// Messages between a Her name player's browser and the room server (with friends), over a WebSocket. Shared by both sides.
// The list of women is only in the browser, so each phone judges its own answers and sends the first woman who counts
// with her points; the room keeps them hidden until everyone's in, then reveals them.
import type { ReadyCheck, RoomJoinError, SharedMessage } from "../../lib/rooms/protocol";
import type { MovedMessage } from "../../lib/rooms/switch";
import type { ANSWER_SECONDS, ROUND_COUNTS } from "./settings";

export { CODE_PATTERN } from "../../lib/rooms/protocol";

export interface Settings {
  rounds: (typeof ROUND_COUNTS)[number];
  seconds: (typeof ANSWER_SECONDS)[number];
}

/** lobby → round (everyone names a woman) → reveal (the garden grows) → … → over. */
export type Phase = "lobby" | "round" | "reveal" | "over";

export interface PublicPlayer {
  id: string;
  name: string;
  isHost: boolean;
  connected: boolean;
  /** Points so far this game (at a reveal, with this round's in). */
  score: number;
  /** Answered this round (who she is stays hidden until the reveal). */
  answered: boolean;
  /** Their colour (an index into PLAYER_COLORS). */
  color: number;
}

/** The woman who counted (her Wikidata number and name) and her points. */
export interface Named {
  woman: number;
  name: string;
  points: number;
}

/** One player's answer to a round: `named` is null for no answer. */
export interface Answer {
  playerId: string;
  named: Named | null;
}

/** One of the game's best answers, for the final screen, and everyone who gave it. */
export interface BestAnswer extends Named {
  playerIds: string[];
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
  /** While answering: when time's up. */
  deadline: number | null;
  /** Your own answer to the round being played: only you're sent it. */
  mine: Named | null;
  /** At the reveal: everyone's answers to the round. */
  answers: Answer[];
  /** After the last round: the game's best answers, best first (up to 3). */
  best: BestAnswer[];
  gameId: string | null;
  /** Between games: who's ready for the next one. */
  ready: ReadyCheck | null;
  /** How many TVs are showing the room (see /tv): with one, the TV plays the reveal and phones wait for it. */
  screens: number;
  /** A TV has finished playing this reveal: the host can move on. */
  revealDone: boolean;
}

export type ClientMessage =
  | SharedMessage
  | { type: "settings"; settings: Partial<Settings> } // only what changed
  /** The categories this browser has played lately, oldest first, so a new game here picks others (see seen.ts). */
  | { type: "seen"; ids: string[] }
  /** Your answer to this round (`index`), judged by your browser. The first that counts is locked in. */
  | ({ type: "answer"; index: number } & Named)
  /** The host moves on after a reveal: the next round, or the final points after the last one. */
  | { type: "next" }
  | { type: "lobby" }
  /** From a TV only: it has finished playing the reveal. */
  | { type: "revealDone" };

/** Up to 8 players' colours, their flowers' in the garden. Index = PublicPlayer.color. */
export const PLAYER_COLORS = ["#e8388f", "#8b5cf6", "#0ea5c6", "#f59e0b", "#22a35a", "#ef5b3c", "#4f6df0", "#b8579b"];

export type JoinError = Exclude<RoomJoinError, "finished">;

export type ServerMessage =
  | { type: "welcome"; playerId: string; token: string }
  | { type: "state"; room: RoomView; you: string; now?: number }
  | { type: "error"; error: JoinError }
  | MovedMessage;
