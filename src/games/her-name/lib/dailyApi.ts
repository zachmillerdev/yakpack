// Her name's Daily roll call, through the shared daily API (src/lib/daily/api.ts), plus starting and saving a day's
// play (worker/her-name.ts), which the browser does itself since there's no room.
import { dailyApi, type DailyInfo } from "../../../lib/daily/api";
import type { HerNameGameResult } from "../../../lib/apiTypes";
import { ensureSession } from "../../../lib/session";
import { getCategory } from "../categories";
import { TIERS } from "../settings";
import { loadWomen } from "../women";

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
  answersLabel: "See everyone you named",
  // One line per round, with how many of each tier you named: "Round 1: 18 named · 🤍9 🩷5 ❤️2 ❤️‍🔥2". No topics:
  // they'd spoil the surprise for friends who haven't played.
  shareLines: async (r) => {
    if (!r.gameId) return [];
    const [game, women] = await Promise.all([fetchGame(r.gameId), loadWomen()]);
    return game.rounds.map((round, i) => {
      const counts = [0, 0, 0, 0];
      for (const id of round.named) {
        const w = women.byId.get(id);
        if (w) counts[w.tier] += 1;
      }
      const hearts = TIERS.map((t, k) => `${t.heart}${counts[k]}`).join(" ");
      return `Round ${i + 1}: ${round.named.length} named · ${hearts}`;
    });
  },
};

export const { fetchToday, fetchLeftovers, fetchResults, shareResults } = dailyApi(HER_NAME_DAILY_INFO);

export async function fetchGame(id: string): Promise<HerNameGameResult> {
  const res = await fetch(`/api/games/${id}`, { credentials: "same-origin" });
  if (!res.ok) throw new Error(`Couldn't load the game (${res.status})`);
  return (await res.json()) as HerNameGameResult;
}

/** Start a day's roll call: its categories, or "finished" if you've already played it. */
export async function startRollCall(day: string): Promise<string[] | "finished"> {
  await ensureSession();
  const res = await fetch(`/api/her-name/daily/${day}/start`, { method: "POST", credentials: "same-origin" });
  if (res.status === 409) return "finished";
  if (!res.ok) throw new Error(`Couldn't start (${res.status})`);
  return ((await res.json()) as { categories: string[] }).categories.filter((id) => getCategory(id));
}

/** Save a finished roll call. "finished" means it was already saved (say, from another tab). */
export async function finishRollCall(day: string, rounds: { points: number; named: number[] }[]): Promise<"saved" | "finished"> {
  const res = await fetch(`/api/her-name/daily/${day}/finish`, {
    method: "POST",
    credentials: "same-origin",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ rounds }),
  });
  if (res.status === 409) return "finished";
  if (!res.ok) throw new Error(`Couldn't save (${res.status})`);
  return "saved";
}
