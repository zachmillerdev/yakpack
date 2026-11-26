// Bits of text shared by the phones (Room.tsx) and the TV (Tv.tsx).
import type { Faceoff, PublicPlayer } from "../protocol";

/** The card as naming ends: "Got 'em!" when they named enough early, "Pencils down!" before judging, else "Time's up!". */
export function endingText(fo: Faceoff): string {
  if (fo.result?.early && fo.result.made) return "Got 'em!";
  if (!fo.result && fo.judge) return "Pencils down!";
  return "Time's up!";
}

/** After the name: "needed 3 and named 2". */
export const namedLine = (got: number, bid: number): string => `needed ${bid} and named ${got}`;

/** A player's game so far, under their name in the standings: "Proved 1 of 2 · called 1 · bets +2". */
export function statsLine(p: PublicPlayer): string {
  const parts = [`Proved ${p.proved} of ${p.tried}`];
  if (p.called) parts.push(`called ${p.called}`);
  if (p.bets) parts.push(`bets ${p.bets > 0 ? "+" : "−"}${Math.abs(p.bets)}`);
  return parts.join(" · ");
}
