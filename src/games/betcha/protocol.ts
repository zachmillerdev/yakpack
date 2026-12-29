// Messages between a Betcha player's browser (or a TV) and the room server, over a WebSocket. Shared by both sides.
import type { ReadyCheck, RoomJoinError, SharedMessage } from "../../lib/rooms/protocol";
import type { MovedMessage } from "../../lib/rooms/switch";
import type { NAME_MINUTES, ROUND_COUNTS } from "./settings";
export { PING, PONG } from "../../lib/rooms/heartbeat";
export { CODE_ALPHABET, CODE_LENGTH, CODE_PATTERN, NAME_MAX_LENGTH, cleanName } from "../../lib/rooms/protocol";

export interface Settings {
  rounds: (typeof ROUND_COUNTS)[number];
  minutes: (typeof NAME_MINUTES)[number];
}

/**
 * lobby → for each face-off: intro (who's playing, the category) → bidding → betting (skipped with nobody sitting out)
 * → naming (after a 3-2-1) → judging (open categories only) → result → … → over (the standings).
 */
export type Phase = "lobby" | "intro" | "bidding" | "betting" | "naming" | "judging" | "result" | "over";

export interface PublicPlayer {
  id: string;
  name: string;
  isHost: boolean;
  connected: boolean;
  score: number;
  /** Their colour (an index into PLAYER_COLORS). */
  color: number;
  /** This game so far: face-offs where they named enough, of those they had to, and "Prove it!"s that paid off. */
  proved: number;
  tried: number;
  called: number;
  /** Points won or lost betting. */
  bets: number;
}

export interface ShownCategory {
  id: string;
  title: string;
  /** How many answers there are, or null for an open category (the host judges it). */
  total: number | null;
}

/** A player sitting out's bet: that the one naming makes it (true), doesn't (false), or no bet (null). */
export interface Bet {
  playerId: string;
  makes: boolean | null;
}

export interface FaceoffResult {
  /** Named enough (in an open category, after the host's judging). */
  made: boolean;
  /** How many counted. */
  got: number;
  /** Who scored the bid. */
  winner: string;
  /** Each bet, with the points it won or lost. */
  bets: { playerId: string; makes: boolean; points: number }[];
  /** A listed category's answers nobody named, for "Missed". */
  missed: string[];
  /** The ending came early: they named enough before time was up. */
  early: boolean;
}

export interface Faceoff {
  /** Which face-off this is (0 first) of `count` in the game, and its round (0 first). */
  index: number;
  count: number;
  round: number;
  /** The two players: `a` bids first. */
  a: string;
  b: string;
  category: ShownCategory;
  /** Whose turn it is to bid. */
  turn: string | null;
  /** The highest bid so far, and the most anyone can bid. */
  bid: { by: string; n: number } | null;
  maxBid: number;
  /** Once someone's said "Prove it!": who's naming them, and who called it. */
  namer: string | null;
  caller: string | null;
  bets: Bet[];
  /** Everything named so far (the answers' names, or for an open category, what was typed). */
  named: string[];
  /** Open categories: whether each answer (by place in `named`) counts, or null until judged. Known ones start true. */
  marks: (boolean | null)[];
  /** Who judges an open category: set when the naming starts, so they can rule as answers come in. */
  judge: string | null;
  /** Naming starts at `startsAt` (after the 3-2-1). */
  startsAt: number | null;
  /** When this step ends: the intro, a bid's time, the bets, the naming, the judging. */
  deadline: number | null;
  /** When the face-off ended, and how it went (once it's over). */
  endedAt: number | null;
  result: FaceoffResult | null;
}

export interface RoomView {
  code: string;
  phase: Phase;
  settings: Settings;
  players: PublicPlayer[];
  /** The face-off on now (or the last one, at the end). */
  faceoff: Faceoff | null;
  /** The game's face-offs, in order: who plays whom. */
  schedule: { a: string; b: string }[];
  /** Between games: who's ready for the next one. */
  ready: ReadyCheck | null;
  /** How many TVs are showing the room (see /tv). */
  screens: number;
  /** At a result: a TV has played it, so the host can move on. */
  revealDone: boolean;
}

export type ClientMessage =
  | SharedMessage
  | { type: "settings"; settings: Partial<Settings> } // only what changed
  | { type: "lobby" }
  /** "Betcha I can name n." */
  | { type: "bid"; n: number }
  | { type: "prove" }
  | { type: "bet"; makes: boolean | null }
  /** One answer, while naming them. */
  | { type: "answer"; text: string }
  /** An open category: done naming (once there are enough). */
  | { type: "done" }
  /** The judge: say whether an answer counts (while naming, only undecided ones), then that they're done. */
  | { type: "mark"; index: number; counts: boolean }
  | { type: "judged" }
  /** The host moves on from a result. */
  | { type: "next" }
  /** From a TV only: it has played the result. */
  | { type: "revealDone" };

/** The players' colours: cherry, blue, mint, gold, plum, pink, brown and slate. Index = PublicPlayer.color. */
export const PLAYER_COLORS = ["#e5403b", "#2f7fd8", "#12a37a", "#c98a00", "#8a3fc4", "#e0559b", "#8a5a3c", "#4b5d73"];

export type JoinError = Exclude<RoomJoinError, "finished">;

export type ServerMessage =
  | { type: "welcome"; playerId: string; token: string }
  | { type: "state"; room: RoomView; you: string; now?: number }
  | { type: "error"; error: JoinError }
  /** `miss`: your answer didn't count (already named, or not on the list). */
  | { type: "notice"; message: string; miss?: boolean }
  | MovedMessage;
