// Bits of text shared by the phones (Room.tsx) and the TV (Tv.tsx).
import type { Faceoff, PublicPlayer, RoomView } from "../protocol";

/**
 * Who judges an open category, as the room will pick them (`pickJudge` in betcha-room.ts): the host, unless they're
 * the one naming; then the first player sitting out, or with nobody sitting out, the one who called it.
 */
export function judgeOf(room: RoomView, fo: Faceoff): string | null {
  if (fo.judge) return fo.judge;
  if (!fo.namer) return null;
  const host = room.players.find((p) => p.isHost && p.connected);
  if (host && host.id !== fo.namer) return host.id;
  return room.players.find((p) => p.connected && p.id !== fo.a && p.id !== fo.b)?.id ?? fo.caller;
}

/**
 * Who judges an open category, in words: "Ann judges." Before anyone's naming it can depend on who does: "Ann judges,
 * or Cy if Ann names." `you`: the phone's player, said as "you" (the TV has none).
 */
export function judgeLine(room: RoomView, fo: Faceoff, you?: string): string {
  const name = (id: string | null | undefined) => (id === you ? "you" : (room.players.find((p) => p.id === id)?.name ?? "someone"));
  const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
  const judges = (id: string | null | undefined) => `${cap(name(id))} ${id === you ? "judge" : "judges"}`;
  const known = judgeOf(room, fo);
  if (known) return `${judges(known)}.`;
  const host = room.players.find((p) => p.isHost && p.connected);
  if (host && host.id !== fo.a && host.id !== fo.b) return `${judges(host.id)}.`;
  const sitting = room.players.find((p) => p.connected && p.id !== fo.a && p.id !== fo.b);
  if (host && sitting) return `${judges(host.id)}, or ${name(sitting.id)} if ${name(host.id)} ${host.id === you ? "name" : "names"}.`;
  return "Whoever says “Prove it!” judges.";
}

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
