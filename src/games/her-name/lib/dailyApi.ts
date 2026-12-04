// Her name's Daily roll call, through the shared daily API (src/lib/daily/api.ts), plus starting and saving a day's
// play (worker/her-name.ts), which the browser does itself since there's no room.
import { dailyApi, type DailyInfo } from "../../../lib/daily/api";
import type { HerNameGameResult } from "../../../lib/apiTypes";
import { reloadForNewVersion } from "../../../lib/reload";
import { ensureSession } from "../../../lib/session";
import { withTimeout } from "../../../lib/timeout";
import { getCategory, levelOf } from "../categories";
import { TIERS } from "../settings";
import { loadWomen } from "../women";

export const LEVEL_NAMES = { easy: "Easy", medium: "Medium", hard: "Hard" } as const;

/** "Roll call #12" */
export const rollCallName = (number: number) => `Roll call #${number}`;

export const HER_NAME_DAILY_INFO: DailyInfo = {
  slug: "her-name",
  gameName: "Her name",
  name: rollCallName,
  max: null,
  itemMax: null,
  noun: "roll call",
  itemWord: "round",
  past: { label: "Past roll calls", path: "/her-name/past-roll-calls" },
  evenCards: true,
  answersLabel: "Round by round",
  itemsOnDesktopOnly: true,
  itemLabel: (id) => ({ text: LEVEL_NAMES[levelOf(id)], className: `level-${levelOf(id)}` }),
  // Two lines: "Her name #12 · 79 points · Top 12%", then how many of each tier you named in all: "🤍9 🩷5 ❤️2 ❤️‍🔥2".
  // No topics: they'd spoil the surprise for friends who haven't played.
  shareText: async (r, top) => {
    const head = `Her name #${r.number} · ${r.total} points${top != null ? ` · Top ${top}%` : ""}`;
    if (!r.gameId) return [head];
    const [game, women] = await Promise.all([fetchGame(r.gameId), loadWomen()]);
    const counts = [0, 0, 0, 0];
    for (const id of game.rounds.flatMap((round) => round.named)) {
      const w = women.byId.get(id);
      if (w) counts[w.tier] += 1;
    }
    return [head, TIERS.map((t, k) => `${t.heart}${counts[k]}`).join(" ")];
  },
};

export const { fetchToday, fetchLeftovers, fetchResults, shareResults } = dailyApi(HER_NAME_DAILY_INFO);

export async function fetchGame(id: string): Promise<HerNameGameResult> {
  const res = await fetch(`/api/games/${id}`, { credentials: "same-origin" });
  if (!res.ok) throw new Error(`Couldn't load the game (${res.status})`);
  return (await res.json()) as HerNameGameResult;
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
