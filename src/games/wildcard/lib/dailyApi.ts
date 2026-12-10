// Wildcard's Daily hand, through the shared daily API (src/lib/daily/api.ts), plus starting and saving a day's play
// (worker/wildcard.ts), which the browser does itself since there's no room.
import { dailyApi, type DailyInfo } from "../../../lib/daily/api";
import type { WildcardGameResult } from "../../../lib/apiTypes";
import { reloadForNewVersion } from "../../../lib/reload";
import { ensureSession } from "../../../lib/session";
import { withTimeout } from "../../../lib/timeout";
import { getCategory } from "../categories";
import { DAILY_ROUNDS, NO_ANSWER_SQUARE, ROUND_SECONDS, TIERS, type Suit } from "../settings";

/** "Daily hand #12" */
export const handName = (number: number) => `Daily hand #${number}`;

/** A round's tier from its points (each tier scores its own), or null for no answer. */
export const tierFromPoints = (points: number) => {
  const i = TIERS.findIndex((t) => t.points === points);
  return i < 0 ? null : i;
};

export const WILDCARD_DAILY_INFO: DailyInfo = {
  slug: "wildcard",
  gameName: "Wildcard",
  name: handName,
  // "70 points", not "70 / 500": a perfect hand is all wildcards, which nobody gets, so the curve fits the scores.
  max: null,
  itemMax: TIERS[4].points,
  noun: "hand",
  itemWord: "round",
  past: { label: "Past hands", path: "/wildcard/past-hands" },
  evenCards: false,
  answersPath: (day) => `/wildcard/daily/${day}/answers`,
  // "Wildcard #12 · 235 points · Top 8%", then a square per round by tier. Never names categories or animals.
  shareText: async (r, top) => [
    `Wildcard #${r.number} · ${r.total} points${top != null ? ` · Top ${top}%` : ""}`,
    r.items
      .map((c) => {
        const t = tierFromPoints(c.score);
        return t == null ? NO_ANSWER_SQUARE : TIERS[t].square;
      })
      .join(""),
  ],
  intro: [
    ["🐾", "Name one animal that fits each category."],
    ["🃏", "The less known it is, the more it scores: up to 100."],
    ["⏱️", `${DAILY_ROUNDS} rounds, ${ROUND_SECONDS} seconds each. A wrong guess costs nothing.`],
  ],
};

export const { fetchToday, fetchLeftovers, fetchResults, shareResults } = dailyApi(WILDCARD_DAILY_INFO);

export async function fetchGame(id: string): Promise<WildcardGameResult> {
  const res = await fetch(`/api/games/${id}`, { credentials: "same-origin" });
  if (!res.ok) throw new Error(`Couldn't load the game (${res.status})`);
  return (await res.json()) as WildcardGameResult;
}

/**
 * Start a day's hand: its categories, or "finished" if you've already played it. A category this page doesn't know
 * means the site has been deployed since it opened: it reloads for the new version, or, if it just did, plays the
 * rest (the server counts a missing round as no answer).
 */
export async function startHand(day: string): Promise<string[] | "finished"> {
  await ensureSession();
  const res = await fetch(`/api/wildcard/daily/${day}/start`, { method: "POST", credentials: "same-origin" });
  if (res.status === 409) return "finished";
  if (!res.ok) throw new Error(`Couldn't start (${res.status})`);
  const categories = ((await res.json()) as { categories: string[] }).categories;
  const known = categories.filter((id) => getCategory(id));
  if (known.length < categories.length && reloadForNewVersion()) return new Promise(() => {});
  return known;
}

export interface SavedRound {
  category: string;
  animal: number | null;
  name: string | null;
  points: number;
  /** Its card's suit, kept so results can draw the card without the animal list. */
  suit?: Suit;
}

/**
 * Save a finished hand. "finished" means it was already saved (from another tab, or a first try whose answer was
 * lost). A request that fails or gets no answer is tried once more.
 */
export async function finishHand(day: string, rounds: SavedRound[]): Promise<"saved" | "finished"> {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await withTimeout((signal) =>
        fetch(`/api/wildcard/daily/${day}/finish`, {
          method: "POST",
          credentials: "same-origin",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ rounds }),
          signal,
        }),
      );
      if (res.status === 409) return "finished";
      if (!res.ok) throw new Error(`Couldn't save (${res.status})`);
      return "saved";
    } catch (err) {
      if (attempt >= 2) throw err;
    }
  }
}
