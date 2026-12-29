// Messages between a Hivemind player's browser (or a TV) and the room server, over a WebSocket. Shared by both sides.
// Answers and bets stay hidden (only who has locked in shows, and your own) until the reveal.
import type { ReadyCheck, RoomJoinError, SharedMessage } from "../../lib/rooms/protocol";
import type { MovedMessage } from "../../lib/rooms/switch";
import type { Answer, Ruling } from "./rules";
import type { ANSWER_SECONDS, Mode, ROUND_COUNTS } from "./settings";
export { PING, PONG } from "../../lib/rooms/heartbeat";
export { CODE_ALPHABET, CODE_LENGTH, CODE_PATTERN, NAME_MAX_LENGTH, cleanName } from "../../lib/rooms/protocol";

export interface Settings {
  mode: Mode;
  rounds: (typeof ROUND_COUNTS)[number];
  seconds: (typeof ANSWER_SECONDS)[number];
}

/** lobby → round (everyone answers and bets) → reveal (the host has the final say on who scores) → scores (the points go up) → … → over (the last round's go up, on the final standings). */
export type Phase = "lobby" | "round" | "reveal" | "scores" | "over";

export interface PublicPlayer {
  id: string;
  name: string;
  isHost: boolean;
  connected: boolean;
  /** Points so far this game (from a reveal on, with this round's in). */
  score: number;
  /** Rounds that scored so far. */
  right: number;
  /** Locked in this round. */
  answered: boolean;
  /** Their color (an index into PLAYER_COLORS). */
  color: number;
}

export interface RoomView {
  code: string;
  phase: Phase;
  settings: Settings;
  players: PublicPlayer[];
  /** Which round this is (0 first), and how many in the game. */
  index: number;
  count: number;
  category: string | null;
  /** While answering: when time's up. */
  deadline: number | null;
  /** While answering: what you've locked in, and the bets you have left (this round's still among them). */
  mine: { text: string; bet: number } | null;
  bets: number[];
  /** From the reveal to the next round (the last one's stay at the end): everyone's answers, with whose they are (someone who's left isn't in `players`). */
  answers: (Answer & { name: string; color: number })[];
  /** At the reveal: who didn't answer (not someone who's only joined since). */
  missed: string[];
  /** Between games: who's ready for the next one. */
  ready: ReadyCheck | null;
  /** How many TVs are showing the room (see /tv). */
  screens: number;
}

export type ClientMessage =
  | SharedMessage
  | { type: "settings"; settings: Partial<Settings> } // only what changed
  /** Your answer and bet for this round (`index`): locked in. */
  | { type: "answer"; index: number; text: string; bet: number }
  /** Host only, at the reveal. */
  | Ruling
  /** The host moves on: from a reveal to the standings, then to the next round, or the end after the last one. */
  | { type: "next" }
  | { type: "lobby" };

/** Up to 8 players' colors, on honey and on white. Index = PublicPlayer.color. */
export const PLAYER_COLORS = ["#d6336c", "#1c7ed6", "#2b8a3e", "#7048e8", "#e8590c", "#0c8599", "#862e9c", "#5c4a3a"];

export type JoinError = Exclude<RoomJoinError, "finished">;

export type ServerMessage =
  | { type: "welcome"; playerId: string; token: string }
  | { type: "state"; room: RoomView; you: string; now?: number }
  | { type: "error"; error: JoinError }
  | MovedMessage;
