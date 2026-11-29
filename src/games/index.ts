import type { ComponentType } from "react";
import ThinkTwice from "./think-twice/ThinkTwice";
import { PUZZLES } from "./think-twice/puzzles";
import { loadProgress } from "./think-twice/lib/progress";
import Ballpark from "./ballpark/Ballpark";
import Slice from "./slice/Slice";
import HerName from "./her-name/HerName";
import Dibs from "./dibs/Dibs";
import Offside from "./offside/Offside";
import Betcha from "./betcha/Betcha";

export type GameMode = "daily" | "solo" | "friends";

export interface Game {
  /** The game's address after /games/, like "think-twice" for /games/think-twice. */
  slug: string;
  title: string;
  /** One line for the landing page card. */
  tagline: string;
  /** How it can be played, shown as chips on the card. Solo only for games meant to be played alone. */
  modes: GameMode[];
  /** Optional: how far the visitor has got, read from their browser. Shown on the card. */
  progress?: () => { done: number; total: number } | null;
  Component: ComponentType;
}

/** Every game on the site, in the order they appear on Yak Pack (the home page). To add a game, add it here. */
export const GAMES: Game[] = [
  {
    slug: "slice",
    title: "Slice",
    tagline: "Grab the biggest slices of the pie.",
    modes: ["daily", "friends"],
    Component: Slice,
  },
  {
    slug: "ballpark",
    title: "Ballpark",
    tagline: "The closer you get, the more you score.",
    modes: ["daily", "friends"],
    Component: Ballpark,
  },
  {
    slug: "dibs",
    title: "Dibs",
    tagline: "How many words can you find? Call dibs before your friends do.",
    modes: ["daily", "friends"],
    Component: Dibs,
  },
  {
    slug: "betcha",
    title: "Betcha",
    tagline: "Bid on how many you can name. Then prove it.",
    modes: ["friends"],
    Component: Betcha,
  },
  {
    slug: "offside",
    title: "Offside",
    tagline: "Pick Premier League players that rack up the biggest number, without going offside.",
    modes: ["daily", "friends"],
    Component: Offside,
  },
  {
    slug: "her-name",
    title: "Her name",
    tagline: "How many women can you name?",
    modes: ["daily", "solo"],
    Component: HerName,
  },
  {
    slug: "think-twice",
    title: "Think Twice",
    tagline: "Classic brain teasers. Explain your reasoning and get it graded.",
    modes: ["solo"],
    progress: () => {
      const solved = Object.values(loadProgress()).filter((r) => r.status === "right").length;
      return solved ? { done: solved, total: PUZZLES.length } : null;
    },
    Component: ThinkTwice,
  },
];
