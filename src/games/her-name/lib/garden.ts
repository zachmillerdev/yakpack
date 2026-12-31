// The Name them all garden: a flower for each player's list, shortest first, taller the more women are on it.
import type { ScoreCounts } from "../../../lib/daily/daily";

/** Past this many other players, their flowers are an even sample, the shortest and the tallest always among them. */
export const MAX_OTHERS = 16;
/** Nobody's list is so short that the tallest flower stands for fewer than this. */
const TALLEST = 30;

export interface Flower {
  key: string;
  /** How tall, 0 to 1. */
  height: number;
  /** Yours, one with fewer names than yours (or as many), or one with more. */
  kind: "you" | "passed" | "ahead";
}

export function garden(count: number, others: ScoreCounts): Flower[] {
  const lists = others.flatMap(([names, players]) => Array<number>(players).fill(names)).sort((a, b) => a - b);
  const shown =
    lists.length <= MAX_OTHERS
      ? lists
      : Array.from({ length: MAX_OTHERS }, (_, i) => lists[Math.round((i * (lists.length - 1)) / (MAX_OTHERS - 1))]);
  const tallest = Math.max(TALLEST, count, ...shown);
  // By square root, so the short ones can be told apart when someone's named hundreds.
  const height = (names: number) => Math.sqrt(names / tallest);
  // The keys stay the same as you name more, so each flower slides to its new place.
  const flowers: Flower[] = shown.map((names, i) => ({
    key: `other-${i}`,
    height: height(names),
    kind: names > count ? "ahead" : "passed",
  }));
  flowers.splice(shown.filter((names) => names <= count).length, 0, { key: "you", height: height(count), kind: "you" });
  return flowers;
}
