// Messages between a Dibs player's browser and the room server (with friends), over a WebSocket. Shared by both sides.
import type { MovedMessage, SwitchGameMessage } from "../../lib/rooms/switch";
export { PING, PONG } from "../../lib/rooms/heartbeat";
export { CODE_ALPHABET, CODE_LENGTH, CODE_PATTERN, NAME_MAX_LENGTH, cleanName } from "../ballpark/protocol";
import type { MODES, SIZES, ROUND_SECONDS } from "./settings";

export type GridSize = (typeof SIZES)[number];
export type RoundSeconds = (typeof ROUND_SECONDS)[number];
export type Mode = (typeof MODES)[number];

export interface Settings {
  mode: Mode;
  size: GridSize;
  seconds: RoundSeconds;
}

/** lobby → playing (everyone finds words at once) → over. */
export type Phase = "lobby" | "playing" | "over";

export interface PublicPlayer {
  id: string;
  name: string;
  isHost: boolean;
  connected: boolean;
  score: number;
  /** Their colour, 0–7, for the words they call dibs on. */
  color: number;
}

/** A word someone called dibs on (or, in Share, found: `by` found it first). */
export interface Claim {
  word: string;
  by: string;
  /** Share: everyone else who found it, in the order they did. */
  also?: string[];
  /** Each finder's points for it. */
  points: number;
  theme: boolean;
  hidden: boolean;
  /** Share, once the round is over: only one player found it, so it scored double. */
  rare?: boolean;
}

/** Everyone who scored a word: in Dibs, whoever called dibs; in Share, everyone who found it (first finder first). */
export const findersOf = (claim: Claim): string[] => [claim.by, ...(claim.also ?? [])];

/** The round's grid. `words` (every word in it) and `hidden` are sent so the browser can check guesses at once. */
export interface PublicGrid {
  letters: string;
  size: number;
  theme: string;
  themeWords: string[];
  words: string[];
  hidden: string;
}

export interface RoomView {
  code: string;
  phase: Phase;
  settings: Settings;
  players: PublicPlayer[];
  grid: PublicGrid | null;
  /** Newest first. */
  claims: Claim[];
  /** While playing: when the round's clock starts, after the countdown (the grid shows from then). */
  startsAt: number | null;
  deadline: number | null;
  /** Once the round is over: who found the hidden word (if anyone), and the 5 best words nobody claimed. */
  hiddenBy: string | null;
  missed: { word: string; points: number; theme: boolean }[];
  gameId: string | null;
  /** The host skipped the end-of-round reveal: everyone goes straight to the standings. */
  revealSkipped: boolean;
  /** The host set reveals to Fast: they play twice as fast, for everyone, this round and later ones (until set back). */
  revealFast: boolean;
  /** A TV has finished playing this round's reveal: phones waiting for it show the standings now, in step with it. */
  revealDone: boolean;
  /** How many TVs are showing the room (see /tv). While there's one, it plays the reveal and the room's sounds. */
  screens: number;
}

export type ClientMessage =
  | { type: "settings"; settings: Partial<Settings> } // only what changed
  | { type: "start" }
  | { type: "claim"; word: string }
  | { type: "playAgain" }
  /** Back to the lobby (to change the settings). */
  | { type: "lobby" }
  | { type: "skipReveal" }
  /** From a TV: it has finished playing the round's reveal (see RoomView.revealDone). */
  | { type: "revealDone" }
  /** Host only: reveals play at normal speed or fast, from now on (part way through one, the rest of it). */
  | { type: "revealSpeed"; fast: boolean }
  | { type: "kick"; playerId: string }
  /** The host disconnects every TV showing the room. */
  | { type: "dropScreens" }
  /** Host only, in the lobby: move the room to another game (src/lib/rooms/switch.ts). */
  | SwitchGameMessage
  /** In the lobby: change your own name (src/lib/rooms/names.ts gives one to anyone who joins without). */
  | { type: "rename"; name: string }
  | { type: "leave" };

export type JoinError = "no_room" | "room_full" | "game_in_progress" | "kicked";

/** How a claim went: yours, someone else's first, not a word in this grid. */
export type ClaimResult = { word: string; result: "yours" | "taken" | "not_in_grid"; by?: string };

export type ServerMessage =
  | { type: "welcome"; playerId: string; token: string }
  | { type: "state"; room: RoomView; you: string; now?: number }
  | { type: "claimed"; claim: ClaimResult }
  | { type: "error"; error: JoinError }
  | { type: "notice"; message: string }
  | MovedMessage;

/** Up to 8 players' colours, in the Game tiles palette. Index = PublicPlayer.color. */
export const PLAYER_COLORS = ["#f2a33a", "#6a7cf0", "#e8657f", "#2fb39a", "#b26ae0", "#e0b92f", "#4fa3e0", "#8a8f99"];
