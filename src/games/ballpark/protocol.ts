// Messages between a Ballpark player's browser and the room server, over a WebSocket.
// Shared by both sides; keep it free of browser- or Worker-only code.
import type { MovedMessage, SwitchGameMessage } from "../../lib/rooms/switch";
import type { Kind, Unit } from "./questions";
import type { PickKind } from "./pickers";

export const MAX_PLAYERS = 8;
export const ROUND_OPTIONS = [5, 10, 15] as const;
export const TIMER_OPTIONS = [30, 45, 60, 0] as const; // seconds, in the order shown; 0 means no timer
export type RoundCount = (typeof ROUND_OPTIONS)[number];
export type TimerSeconds = (typeof TIMER_OPTIONS)[number];

export const NAME_MAX_LENGTH = 8;
/** Room codes use letters that can't be mistaken for each other (no I, O, L). */
export const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ";
export const CODE_LENGTH = 4;
export const CODE_PATTERN = /^[A-HJKMNP-Z]{4}$/;

export interface Settings {
  rounds: RoundCount;
  timer: TimerSeconds;
}

export type Phase = "lobby" | "question" | "reveal" | "finished";

export interface PublicPlayer {
  id: string;
  name: string;
  isHost: boolean;
  connected: boolean;
  score: number;
  /** During a question: whether they've locked in a guess (the guess itself stays hidden). */
  answered: boolean;
  /** Their colour on a TV (an index into PLAYER_COLORS). */
  color: number;
}

export interface PublicQuestion {
  id: string;
  prompt: string;
  unit: Unit;
  countLabel?: string;
  /** Answer by picking from a list (see pickers.ts). */
  pick?: PickKind;
  /** Show the thousand/million/billion buttons (see hasScales). */
  scales?: boolean;
}

export interface RoundResult {
  playerId: string;
  /** null when the player didn't answer in time. */
  guess: number | null;
  /** What they picked, for pick questions (an option id from pickers.ts). */
  pick?: string;
  points: number;
}

export interface Reveal {
  answer: number;
  answerText: string;
  explanation: string;
  kind: Kind;
  source: { label: string; url: string };
  results: RoundResult[];
}

export interface RoomView {
  code: string;
  phase: Phase;
  settings: Settings;
  players: PublicPlayer[];
  /** 0-based index of the current question, and how many there are this game. */
  round: number;
  totalRounds: number;
  question: PublicQuestion | null;
  /** When the current question closes (ms since epoch), if there's a timer. */
  deadline: number | null;
  /** Your own locked-in guess for the current question. */
  yourGuess: number | null;
  /** Your locked-in pick, for pick questions. */
  yourPick: string | null;
  reveal: Reveal | null;
  /** Once a finished game is saved: its id, for the results page at /games/ballpark/results/:id. */
  gameId: string | null;
  /** Set for a Daily: which day, its number, and whether the finished game has been saved yet. */
  daily: { day: string; number: number; saved: boolean } | null;
  /** How many TVs are showing the room (see /tv): with one, it shows the reveal's scoreboard and plays the room's sounds. */
  screens: number;
}

export type ClientMessage =
  | { type: "settings"; settings: Partial<Settings> } // only what changed
  | { type: "start" }
  | { type: "guess"; value: number }
  | { type: "guess"; pick: string }
  | { type: "next" }
  | { type: "playAgain" }
  | { type: "kick"; playerId: string }
  /** The host disconnects every TV showing the room. */
  | { type: "dropScreens" }
  /** Host only, in the lobby: move the room to another game (src/lib/rooms/switch.ts). */
  | SwitchGameMessage
  /** In the lobby: change your own name (src/lib/rooms/names.ts gives one to anyone who joins without). */
  | { type: "rename"; name: string }
  | { type: "leave" };

/** Why you couldn't join or were removed ("finished": a Daily you've already played). */
export type JoinError = "no_room" | "room_full" | "game_in_progress" | "kicked" | "finished";

export type ServerMessage =
  | { type: "welcome"; playerId: string; token: string }
  | { type: "state"; room: RoomView; you: string; now?: number }
  | { type: "error"; error: JoinError }
  | { type: "notice"; message: string }
  | MovedMessage;

/** Up to 8 players' colours on a TV, bright on the night field. Index = PublicPlayer.color. */
export const PLAYER_COLORS = ["#ffb935", "#6a9cf0", "#ff7a66", "#63d98f", "#c78af0", "#5fd3e0", "#f07ab8", "#d8c9a3"];

export function cleanName(raw: string): string {
  return raw.replace(/\s+/g, " ").trim().slice(0, NAME_MAX_LENGTH).trimEnd();
}

/** Heartbeat: the browser sends PING, the server answers PONG (see useRoomSocket and BallparkRoom). */
export { PING, PONG } from "../../lib/rooms/heartbeat";
