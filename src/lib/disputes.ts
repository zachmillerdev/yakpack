// A guess that didn't count, which a player can say should have (ui/Disputes.tsx, POST /api/disputes). Shared by the
// browser and the Worker.

import { shortHash } from "./crash";

/** The games that check what you type against a list. (Betcha's open categories have a judge instead.) */
export const DISPUTE_GAMES = ["slice", "betcha", "wildcard", "her-name"] as const;
export type DisputeGame = (typeof DISPUTE_GAMES)[number];

export const MAX_DISPUTE_CHARS = 60;

export interface Rejected {
  guess: string;
  /** The category it was for, or null if the game doesn't know the name at all, whatever the category. */
  categoryId: string | null;
}

/** A disputed guess's id: a hash, so an issue can name it without the text a player typed. */
export const disputeId = (game: string, categoryId: string, guess: string): Promise<string> => shortHash(`${game}:${categoryId}:${guess}`);

/** GET /api/disputes: a guess enough people say should have counted. */
export interface Dispute {
  /** Says which guess without repeating it (disputeId). */
  id: string;
  game: string;
  categoryId: string | null;
  guess: string;
  players: number;
}
