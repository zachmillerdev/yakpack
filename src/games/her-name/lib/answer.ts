import type { Woman } from "../women";

/** A round's answer: the woman named, or the least known of several (roll calls used to take as many as you could name). */
export function answerOf(named: Woman[]): Woman | null {
  return named.reduce<Woman | null>((best, w) => (!best || w.rank > best.rank ? w : best), null);
}
