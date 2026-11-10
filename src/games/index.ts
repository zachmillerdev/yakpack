import type { ComponentType } from "react";
import ThinkTwice from "./think-twice/ThinkTwice";
import { PUZZLES } from "./think-twice/puzzles";
import { loadProgress } from "./think-twice/lib/progress";
import Ballpark from "./ballpark/Ballpark";
import { QUESTION_COUNT } from "./ballpark/questions";
import { MAX_PLAYERS } from "./ballpark/protocol";

export interface Game {
  /** The game's address after /games/, like "think-twice" for /games/think-twice. */
  slug: string;
  title: string;
  /** One line for the landing page card. */
  tagline: string;
  /** Small facts shown on the card, like "35 puzzles". */
  facts: string[];
  /** Optional: how far the visitor has got, read from their browser. Shown on the card. */
  progress?: () => { done: number; total: number } | null;
  Component: ComponentType;
}

/** Every game on the site, in the order they appear in The Yak Pack (/games). To add a game, add it here. */
export const GAMES: Game[] = [
  {
    slug: "think-twice",
    title: "Think Twice",
    tagline: "Classic brain teasers. Explain your reasoning and get it graded.",
    facts: [`${PUZZLES.length} puzzles`, "Logic, probability, game theory"],
    progress: () => {
      const solved = Object.values(loadProgress()).filter((r) => r.status === "right").length;
      return solved ? { done: solved, total: PUZZLES.length } : null;
    },
    Component: ThinkTwice,
  },
  {
    slug: "ballpark",
    title: "Ballpark",
    tagline: "Guess the number. The closer you get, the more you score.",
    facts: [`${QUESTION_COUNT} questions`, `Solo or up to ${MAX_PLAYERS} players`],
    Component: Ballpark,
  },
];
