// Her name's Daily roll call, through the shared daily API (src/lib/daily/api.ts), plus starting and saving a day's
// play (worker/her-name.ts), which the browser does itself since there's no room.
import { dailyApi, type DailyInfo } from "../../../lib/daily/api";
import type { GameResult, HerNameGameResult } from "../../../lib/apiTypes";
import { reloadForNewVersion } from "../../../lib/reload";
import { ensureSession } from "../../../lib/session";
import { withTimeout } from "../../../lib/timeout";
import { getCategory } from "../categories";
import { NO_ANSWER, TIERS, tierOfPoints } from "../settings";

/** "Roll call #12" */
export const rollCallName = (number: number) => `Roll call #${number}`;

export const HER_NAME_DAILY_INFO: DailyInfo = {
  slug: "her-name",
  gameName: "Her name",
  name: rollCallName,
  // "70 points", not "70 / 500": nobody names five hidden gems, so the curve fits the scores.
  max: null,
  itemMax: TIERS[4].points,
  noun: "roll call",
  itemWord: "round",
  past: { label: "Past roll calls", path: "/her-name/past-roll-calls" },
  answersLabel: "Your answers",
  itemsOnDesktopOnly: true,
  // Two lines: "Her name #12 · 235 points · Top 12%", then a heart per round by tier: "🤍❤️🩷⬛💎". No topics: they'd spoil
  // the surprise for friends who haven't played.
  shareText: async (r, top) => [
    `Her name #${r.number} · ${r.total} points${top != null ? ` · Top ${top}%` : ""}`,
    r.items
      .map((c) => {
        const t = tierOfPoints(c.score);
        return t == null ? NO_ANSWER : TIERS[t].heart;
      })
      .join(""),
  ],
};

export const { fetchToday, fetchLeftovers, fetchResults, shareResults } = dailyApi(HER_NAME_DAILY_INFO);

/** A saved game: a roll call, unless it could be any (the results page). */
export async function fetchGame<T extends GameResult = HerNameGameResult>(id: string): Promise<T> {
  const res = await fetch(`/api/games/${id}`, { credentials: "same-origin" });
  if (!res.ok) throw new Error(String(res.status));
  return (await res.json()) as T;
}

/**
 * Start a day's roll call: its categories, or "finished" if you've already played it. A category this page doesn't
 * know means the site has been deployed since it opened (left in a tab for days): it reloads for the new version, or,
 * if it just did, plays the rest (the server counts a missing round as 0).
 */
export async function startRollCall(day: string): Promise<string[] | "finished"> {
  await ensureSession();
  const res = await fetch(`/api/her-name/daily/${day}/start`, { method: "POST", credentials: "same-origin" });
  if (res.status === 409) return "finished";
  if (!res.ok) throw new Error(`Couldn't start (${res.status})`);
  const categories = ((await res.json()) as { categories: string[] }).categories;
  const known = categories.filter((id) => getCategory(id));
  if (known.length < categories.length && reloadForNewVersion()) return new Promise(() => {});
  return known;
}

/**
 * Save a finished roll call, each round with its category. "finished" means it was already saved (from another tab,
 * or a first try whose answer was lost). A request that fails or gets no answer is tried once more.
 */
export async function finishRollCall(
  day: string,
  rounds: { category: string; points: number; named: number[] }[],
): Promise<"saved" | "finished"> {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await withTimeout((signal) =>
        fetch(`/api/her-name/daily/${day}/finish`, {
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

/** The day's Woman of the day (worker/her-name-featured.ts), saved by the nightly run. */
export interface FeaturedWoman {
  id: number;
  name: string;
  /** Wikipedia's one line: "Polish-French physicist and chemist (1867–1934)" */
  description: string | null;
  /** Two sentences about her, written by Claude from Wikipedia. */
  summary: string;
  photo: string | null;
  /** "Henri Manuel, Public domain" */
  credit: string | null;
  photoPage: string | null;
  url: string;
}

/** The day's Woman of the day (null if it has none) and how many of its players named her. Only once you've finished it. */
export async function fetchWoman(day: string): Promise<{ woman: FeaturedWoman | null; named: number; players: number }> {
  const res = await fetch(`/api/her-name/daily/${day}/woman`, { credentials: "same-origin" });
  if (!res.ok) throw new Error(`Couldn't load the Woman of the day (${res.status})`);
  return (await res.json()) as { woman: FeaturedWoman | null; named: number; players: number };
}
