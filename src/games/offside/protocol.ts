// Messages between an Offside player's browser and the room server (with friends), over a WebSocket. Shared by both sides.
import type { ReadyCheck, RoomJoinError, SharedMessage, StandingsStep } from "../../lib/rooms/protocol";
import type { MovedMessage } from "../../lib/rooms/switch";
export { PING, PONG } from "../../lib/rooms/heartbeat";
export { CODE_ALPHABET, CODE_LENGTH, CODE_PATTERN, NAME_MAX_LENGTH, cleanName } from "../../lib/rooms/protocol";
import type { ANSWER_SECONDS, QUESTION_COUNTS } from "./settings";
import type { Round } from "./data";

export interface Settings {
  questions: (typeof QUESTION_COUNTS)[number];
  seconds: (typeof ANSWER_SECONDS)[number];
}

/** lobby → question (everyone picks a player) → reveal (everyone's picks and points) → … → over (the standings). */
export type Phase = "lobby" | "question" | "reveal" | "over";

export interface PublicPlayer {
  id: string;
  name: string;
  isHost: boolean;
  connected: boolean;
  /** Points so far this game. */
  score: number;
  /** Answered this question (who they picked stays hidden until the reveal). */
  answered: boolean;
  /** Their colour on a TV (an index into PLAYER_COLORS). */
  color: number;
}

/** A question as shown: what to get the most of, and its rule (a limit for the one player you pick, or a filter). */
export type ShownQuestion = Round;

/** A footballer, the stat that counts and (in a round with a limit) the limited one. Their traits are in the browser's data. */
export interface ShownPick {
  id: string;
  name: string;
  most: number;
  limited?: number;
}

/** One player's answer, at the reveal: who they picked (null if they didn't answer) and the points it scored. */
export interface Answer {
  playerId: string;
  pick: ShownPick | null;
  points: number;
}

export interface RoomView {
  code: string;
  phase: Phase;
  settings: Settings;
  players: PublicPlayer[];
  /** Which question this is (0 first), and how many in the game. */
  index: number;
  count: number;
  question: ShownQuestion | null;
  /** While answering: when time's up. */
  deadline: number | null;
  /** At the reveal (and after the last question): everyone's answers, best first, and the best possible one. */
  answers: Answer[];
  best: ShownPick | null;
  gameId: string | null;
  /** At a reveal: whether the standings come next, or are showing (StandingsStep). */
  standings: StandingsStep;
  /** Between games: who's ready for the next one. */
  ready: ReadyCheck | null;
  /** How many TVs are showing the room (see /tv): with one, the TV plays the reveal and phones wait for it. */
  screens: number;
  /** At a reveal: a TV has finished its VAR check, so the host can move on. */
  revealDone: boolean;
}

export type ClientMessage =
  | SharedMessage
  | { type: "settings"; settings: Partial<Settings> } // only what changed
  /** Your pick for this question (a player's id). It can be changed until the reveal. */
  | { type: "answer"; pick: string }
  /** The host moves on: from a reveal to the standings, then to the next question, or the end after the last one. */
  | { type: "next" }
  /** Back to the lobby (to change the settings). */
  | { type: "lobby" }
  /** From a TV only: its VAR check is over (the host's Next waits for it). */
  | { type: "revealDone" };

/** Up to 8 players' colours on a TV, strong enough on the pale pitch. Index = PublicPlayer.color. */
export const PLAYER_COLORS = ["#6c5ce7", "#e8633a", "#0f9b74", "#d4437a", "#2f7fd8", "#c98a00", "#8a5a3c", "#4b5d73"];

export type JoinError = Exclude<RoomJoinError, "finished">;

export type ServerMessage =
  | { type: "welcome"; playerId: string; token: string }
  | { type: "state"; room: RoomView; you: string; now?: number }
  | { type: "error"; error: JoinError }
  | MovedMessage;
