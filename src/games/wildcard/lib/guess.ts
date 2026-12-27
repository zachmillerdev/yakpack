// Bits a round needs in the Daily and in rooms alike.
import { useSyncExternalStore } from "react";
import type { Guess } from "../animals";

/** What a guess that didn't count says. */
export function missText(g: Exclude<Guess, { result: "counted" }>): string {
  if (g.result === "no-fit") return `${g.animal.name} doesn't fit.`;
  if (g.result === "too-broad") return "Too broad. Name a kind.";
  if (g.result === "unsure") return "Not sure which animal. Check the spelling.";
  return "Not an animal we know.";
}

/**
 * Which category a guess that didn't count can be disputed for: null for an animal we don't know (in any), undefined when
 * there's nothing to dispute (it's too broad).
 */
export const disputeFor = (g: Exclude<Guess, { result: "counted" }>, categoryId: string): string | null | undefined =>
  g.result === "no-fit" ? categoryId : g.result === "too-broad" ? undefined : null;

/** The time now (to the quarter second), re-rendering every quarter second while `on`. */
const tick = (callback: () => void) => {
  const id = setInterval(callback, 250);
  return () => clearInterval(id);
};
const still = () => () => {};
const quarterSecond = () => Math.floor(Date.now() / 250) * 250;
export const useNow = (on: boolean) => useSyncExternalStore(on ? tick : still, quarterSecond);
