// Each game's page, for the app's routes (App.tsx) and Yak Pack's cards. What each game is called and how it's played is
// in list.ts, which the Worker reads too.
import type { ComponentType } from "react";
import { lazyPage } from "../lib/lazyPage";
import { GAME_LIST, type GameMode, type GameSlug } from "./list";
import { PUZZLE_COUNT } from "./think-twice/puzzleCount";
import { loadProgress } from "./think-twice/lib/progress";

interface GamePage {
  /** Loaded only when the game is opened, so other pages don't download it (App.tsx shows nothing meanwhile). */
  Component: ComponentType;
  /** Optional: how far the visitor has got, read from their browser. Shown on the card. */
  progress?: () => { done: number; total: number } | null;
}

export interface Game extends GamePage {
  slug: GameSlug;
  name: string;
  tagline: string;
  modes: readonly GameMode[];
}

const PAGES: Record<GameSlug, GamePage> = {
  slice: { Component: lazyPage(() => import("./slice/Slice")) },
  ballpark: { Component: lazyPage(() => import("./ballpark/Ballpark")) },
  dibs: { Component: lazyPage(() => import("./dibs/Dibs")) },
  betcha: { Component: lazyPage(() => import("./betcha/Betcha")) },
  hivemind: { Component: lazyPage(() => import("./hivemind/Hivemind")) },
  wildcard: { Component: lazyPage(() => import("./wildcard/Wildcard")) },
  "her-name": { Component: lazyPage(() => import("./her-name/HerName")) },
  offside: { Component: lazyPage(() => import("./offside/Offside")) },
  "think-twice": {
    Component: lazyPage(() => import("./think-twice/ThinkTwice")),
    progress: () => {
      const solved = Object.values(loadProgress()).filter((r) => r.status === "right").length;
      return solved ? { done: solved, total: PUZZLE_COUNT } : null;
    },
  },
};

/** Every game on the site, in the order they appear on Yak Pack (the home page). */
export const GAMES: Game[] = GAME_LIST.map((game) => ({ ...game, ...PAGES[game.slug] }));
