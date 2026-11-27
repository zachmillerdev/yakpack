import type { ComponentType } from "react";
import ThinkTwice from "./think-twice/ThinkTwice";
import { PUZZLES } from "./think-twice/puzzles";
import { loadProgress } from "./think-twice/lib/progress";
import Ballpark from "./ballpark/Ballpark";
import { MAX_PLAYERS } from "./ballpark/protocol";
import { QUESTION_COUNT } from "./ballpark/questions";
import Slice from "./slice/Slice";
import { MAX_PLAYERS as SLICE_MAX_PLAYERS } from "./slice/protocol";
import HerName from "./her-name/HerName";
import Dibs from "./dibs/Dibs";
import { MAX_PLAYERS as DIBS_MAX_PLAYERS } from "./dibs/settings";
import Offside from "./offside/Offside";
import { MAX_PLAYERS as OFFSIDE_MAX_PLAYERS } from "./offside/settings";
import Betcha from "./betcha/Betcha";
import { MAX_PLAYERS as BETCHA_MAX_PLAYERS, MIN_PLAYERS as BETCHA_MIN_PLAYERS } from "./betcha/settings";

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

/** Every game on the site, in the order they appear on Yak Pack (the home page). To add a game, add it here. */
export const GAMES: Game[] = [
  {
    slug: "slice",
    title: "Slice",
    tagline: "Grab the biggest slices of the pie.",
    facts: [`Up to ${SLICE_MAX_PLAYERS} players`, `${__SLICE_CATEGORY_COUNT__} categories`],
    Component: Slice,
  },
  {
    slug: "ballpark",
    title: "Ballpark",
    tagline: "The closer you get, the more you score.",
    facts: [`Up to ${MAX_PLAYERS} players`, `${QUESTION_COUNT} questions`],
    Component: Ballpark,
  },
  {
    slug: "dibs",
    title: "Dibs",
    tagline: "How many words can you find? Call dibs before your friends do.",
    facts: [`Up to ${DIBS_MAX_PLAYERS} players`],
    Component: Dibs,
  },
  {
    slug: "betcha",
    title: "Betcha",
    tagline: "Bid on how many you can name. Then prove it.",
    facts: [`${BETCHA_MIN_PLAYERS} to ${BETCHA_MAX_PLAYERS} players`],
    Component: Betcha,
  },
  {
    slug: "offside",
    title: "Offside",
    tagline: "Pick Premier League players that rack up the biggest number, without going offside.",
    facts: [`Up to ${OFFSIDE_MAX_PLAYERS} players`],
    Component: Offside,
  },
  {
    slug: "her-name",
    title: "Her name",
    tagline: "How many women can you name?",
    facts: [`${__HER_NAME_WOMEN__.toLocaleString("en-US")} women`],
    Component: HerName,
  },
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
];
