// Messages between a Slice player's browser and the room server, over a WebSocket.
// Shared by both sides; keep it free of browser- or Worker-only code.
import type { MovedMessage, SwitchGameMessage } from "../../lib/rooms/switch";
import type { ListKind } from "./lists";

export { PING, PONG } from "../../lib/rooms/heartbeat";
export { CODE_ALPHABET, CODE_LENGTH, CODE_PATTERN, NAME_MAX_LENGTH, cleanName } from "../ballpark/protocol";

export const MAX_PLAYERS = 8;
export const ROUND_OPTIONS = [5, 10, 15] as const;
export const TIMER_OPTIONS = [30, 45, 60, 0] as const; // seconds per turn, in the order shown; 0 means no timer
/** Lives each player starts every category with. A wrong answer or running out of time costs one. */
export const LIVES_OPTIONS = [1, 2, 3] as const;
export const DEFAULT_LIVES = 3;
/** `turns`: one guess at a time, in turn order. `race`: everyone at once, and the first to name an answer gets it. */
export const MODE_OPTIONS = ["turns", "race"] as const;
/** A race's clock: seconds for the whole category. */
export const RACE_TIMER_OPTIONS = [45, 90, 120] as const;
export const DEFAULT_RACE_TIMER = 90;
/** A 3-2-1 countdown, showing the first category, before a game's first turn (not in a daily pie). */
export const COUNTDOWN_SECONDS = 3;
/** The last seconds of a turn: a tick each second, so the turn doesn't run out with no warning. */
export const FINAL_SECONDS = 5;
export type RoundCount = (typeof ROUND_OPTIONS)[number];
export type TimerSeconds = (typeof TIMER_OPTIONS)[number];
export type LivesCount = (typeof LIVES_OPTIONS)[number];
export type Mode = (typeof MODE_OPTIONS)[number];
export type RaceSeconds = (typeof RACE_TIMER_OPTIONS)[number];

export interface Settings {
  /** How many categories (capped at how many exist). */
  rounds: RoundCount;
  /** Seconds per turn (taking turns). */
  timer: TimerSeconds;
  lives: LivesCount;
  mode: Mode;
  /** Seconds per category (racing). */
  raceTimer: RaceSeconds;
}

/** lobby → turns (players take turns guessing) → reveal (category over) → … → finished. */
export type Phase = "lobby" | "turns" | "reveal" | "finished";

export interface PublicPlayer {
  id: string;
  name: string;
  isHost: boolean;
  connected: boolean;
  score: number;
  /** Their slice color, 0–7: fixed for the whole game. */
  color: number;
}

/** An answer that's been found (or, once the category is over, any answer). */
export interface PublicAnswer {
  points: number;
  /** The answer's id in its pick list. */
  id: string;
  label: string;
  valueText: string;
  /** Who found it (missing for an answer nobody found). */
  foundBy?: string;
}

export interface PublicCategory {
  id: string;
  title: string;
  measure: string;
  note?: string;
  /** The list to pick from, or missing for free typing. */
  list?: ListKind;
  /** The answers are people ("who isn't on the list"). */
  people: boolean;
  /**
   * While the category is played: only the answers found so far, in the order they were found. Once it's over:
   * all of them, biggest first.
   */
  answers: PublicAnswer[];
  /** How many answers are still hidden. Their sizes aren't sent. */
  remaining: number;
  source: { label: string; url: string };
}

export type GuessResult = "right" | "wrong" | "timeout";

/** One turn's outcome, shown in the category's log. */
export interface TurnLogEntry {
  playerId: string;
  result: GuessResult;
  /** What they named (empty for a timeout). */
  label: string;
  points: number;
}

export interface RoomView {
  code: string;
  phase: Phase;
  settings: Settings;
  players: PublicPlayer[];
  /** 0-based index of the current category, and how many this game has. */
  round: number;
  totalRounds: number;
  /** How many categories exist, so the lobby can show which game lengths are possible. */
  categoryCount: number;
  category: PublicCategory | null;
  /** Turn order for this category, and whose turn it is (null between turns, and always in a race). */
  order: string[];
  turn: string | null;
  /** When the current turn runs out (ms since epoch), if there's a timer. In a race: when the category does. */
  deadline: number | null;
  /**
   * At the start of a game (and of every category in a race): when the countdown ends and guessing starts (no
   * guesses before then).
   */
  startsAt: number | null;
  /**
   * Lives each player has left in this category, by player id. Players with none left sit out the rest of the
   * category; it ends when every answer is found or nobody has any lives left.
   */
  lives: Record<string, number>;
  /** Wrong answers already named this category: pick-list ids, or typed answers as compactText (match.ts). */
  wrongIds: string[];
  /** Points each player has scored in this category, by player id. */
  roundPoints: Record<string, number>;
  log: TurnLogEntry[];
  /** The title of the category the host just skipped, until someone guesses in its replacement. */
  skipped: string | null;
  /** Whether there's an unused category left to skip to. */
  canSkip: boolean;
  /** Once a finished game is saved: its id. */
  gameId: string | null;
  /** A Daily pie (today's or an old one): which day, and whether the finished play has been saved yet. */
  daily: { day: string; number: number; saved: boolean } | null;
  /**
   * How many TVs are showing the room (see /tv). With one, phones show less (the TV has the pie and scores) and
   * leave the room's music and shared sounds to it.
   */
  screens: number;
}

export type ClientMessage =
  | { type: "settings"; settings: Partial<Settings> } // only what changed
  | { type: "start" }
  | { type: "guess"; pick: string }
  | { type: "guess"; text: string }
  | { type: "next" }
  /** Host only, during turns: swap the current category for a new one. */
  | { type: "skip" }
  | { type: "playAgain" }
  | { type: "kick"; playerId: string }
  /** Host only: disconnect the room's TVs. */
  | { type: "dropScreens" }
  /** Host only, in the lobby: move the room to another game (src/lib/rooms/switch.ts). */
  | SwitchGameMessage
  /** In the lobby: change your own name (src/lib/rooms/names.ts gives one to anyone who joins without). */
  | { type: "rename"; name: string }
  | { type: "leave" };

/** Why you couldn't join or were removed. */
/** `finished`: a daily pie you've already finished (it can't be played again). */
export type JoinError = "no_room" | "room_full" | "game_in_progress" | "kicked" | "finished";

export type ServerMessage =
  | { type: "welcome"; playerId: string; token: string }
  | { type: "state"; room: RoomView; you: string; now?: number }
  | { type: "error"; error: JoinError }
  | { type: "notice"; message: string }
  | MovedMessage;

/**
 * Slice colors for up to 8 players, bright like game pieces. Index = PublicPlayer.color. The order matters: the first
 * players get the strongest contrasts (violet and lemon). No green, as that's the "right answer" color, and no
 * golden yellow, which blends into the crust. No reds or corals, so a player's color is never mistaken for the red
 * hearts (lives).
 */
export const PLAYER_COLORS = ["#8b5cf6", "#cdbb00", "#12b3a4", "#ec4f9b", "#3b63e0", "#55657d", "#3fb3f0", "#9a6a43"];
