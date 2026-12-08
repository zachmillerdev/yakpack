// Offside's Daily, through the shared daily API (src/lib/daily/api.ts), plus starting and saving a day's team
// (worker/offside.ts), which the browser does itself since there's no room. And reading a finished game back.
import { dailyApi, type DailyInfo } from "../../../lib/daily/api";
import type { OffsideGameResult } from "../../../lib/apiTypes";
import { ensureSession } from "../../../lib/session";
import { withTimeout } from "../../../lib/timeout";
import type { Round } from "../data";
import { pickBand } from "../settings";
import { statOf } from "../data";

/** "Daily lineup #12" */
export const dailyName = (number: number) => `Daily lineup #${number}`;

/** A Daily's question as the browser gets it: no best answer until the results. */
export type ShownQuestion = Round;

export const OFFSIDE_DAILY_INFO: DailyInfo = {
  slug: "offside",
  gameName: "Offside",
  name: dailyName,
  max: null,
  itemMax: null,
  noun: "lineup",
  itemWord: "round",
  past: { label: "Past lineups", path: "/offside/past-lineups" },
  evenCards: false,
  // Just the number, with Top % beside it: the question's chips, just above, say what it counts ("league goals
  // in one season" after the number was a mouthful).
  bareScore: true,
  // "Offside #12 · Top 8%", then a square per pick for how good it was, or 🚩 for an offside one. No numbers or
  // names: they'd give the question away.
  shareText: async (r, top) => {
    const head = `Offside #${r.number}${top != null ? ` · Top ${top}%` : ""}`;
    if (!r.gameId) return [head];
    const g = await fetchGame(r.gameId);
    const best = g.best.map((p) => statOf(p, g.question));
    const squares = g.picks
      .map((p, i) => (g.offsidePicks[i] ? "🚩" : { high: "🟩", middle: "🟨", low: "🟥" }[pickBand(statOf(p, g.question), best)]))
      .join("");
    return [head, squares];
  },
};

export const { fetchToday, fetchLeftovers, fetchResults, shareResults } = dailyApi(OFFSIDE_DAILY_INFO);

export async function fetchGame(id: string): Promise<OffsideGameResult> {
  const res = await fetch(`/api/games/${id}`, { credentials: "same-origin" });
  if (!res.ok) throw new Error(`Couldn't load the game (${res.status})`);
  return (await res.json()) as OffsideGameResult;
}

/** A day's question, without starting it (for the home card). */
export async function fetchQuestion(day: string): Promise<{ question: ShownQuestion; number: number }> {
  const res = await fetch(`/api/offside/daily/${day}/question`, { credentials: "same-origin" });
  if (!res.ok) throw new Error(`Couldn't load the question (${res.status})`);
  return (await res.json()) as { question: ShownQuestion; number: number };
}

/** Start a day's Daily: its question, or "finished" if you've already played it. */
export async function startDaily(day: string): Promise<{ question: ShownQuestion; number: number } | "finished"> {
  await ensureSession();
  const res = await fetch(`/api/offside/daily/${day}/start`, { method: "POST", credentials: "same-origin" });
  if (res.status === 409) return "finished";
  if (!res.ok) throw new Error(`Couldn't start (${res.status})`);
  return (await res.json()) as { question: ShownQuestion; number: number };
}

/**
 * Save a finished team. "finished" means it was already saved (from another tab, or a first try whose answer was
 * lost). A request that fails or gets no answer is tried once more.
 */
export async function finishDaily(day: string, picks: string[]): Promise<"saved" | "finished"> {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await withTimeout((signal) =>
        fetch(`/api/offside/daily/${day}/finish`, {
          method: "POST",
          credentials: "same-origin",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ picks }),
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

const progressKey = (day: string) => `offside:daily:${day}`;

/** The picks so far in a day's Daily, kept in this browser: each pick is final, so a reload carries on, not over. */
export function loadPicks(day: string): string[] {
  try {
    const saved = JSON.parse(localStorage.getItem(progressKey(day)) ?? "[]") as unknown;
    return Array.isArray(saved) ? saved.filter((p): p is string => typeof p === "string") : [];
  } catch {
    return [];
  }
}

export function savePicks(day: string, picks: string[] | null): void {
  try {
    if (picks) localStorage.setItem(progressKey(day), JSON.stringify(picks));
    else localStorage.removeItem(progressKey(day));
  } catch {
    // Blocked storage: a reload starts the team again, that's all.
  }
}
