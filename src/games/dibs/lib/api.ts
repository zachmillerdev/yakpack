// Dibs' Daily, through the shared daily API (src/lib/daily/api.ts), plus starting and saving a day's play
// (worker/dibs.ts), which the browser does itself since there's no room. And reading a finished game back.
import { dailyApi, type DailyInfo } from "../../../lib/daily/api";
import type { DibsGameResult, DibsStats } from "../../../lib/apiTypes";
import { ensureSession } from "../../../lib/session";
import type { PublicGrid } from "../protocol";

/** "Daily #12" */
export const dailyName = (number: number) => `Daily #${number}`;

export const DIBS_DAILY_INFO: DailyInfo = {
  slug: "dibs",
  gameName: "Dibs",
  name: dailyName,
  max: null,
  itemMax: null,
  noun: "daily",
  itemWord: "grid",
  past: { label: "Past dailies", path: "/dibs/past-dailies" },
  evenCards: true,
  answersLabel: "All words",
  // Two lines: "Dibs #12 · 31 points · Top 18%", then "14 words · ⭐ hidden word". No words: they'd spoil it.
  shareText: async (r, top) => {
    const head = `Dibs #${r.number} · ${r.total} points${top != null ? ` · Top ${top}%` : ""}`;
    if (!r.gameId) return [head];
    const game = await fetchGame(r.gameId);
    return [head, `${game.words.length} ${game.words.length === 1 ? "word" : "words"}${game.hiddenBy ? " · ⭐ hidden word" : ""}`];
  },
};

export const { fetchToday, fetchLeftovers, fetchResults, shareResults } = dailyApi(DIBS_DAILY_INFO);

export async function fetchGame(id: string): Promise<DibsGameResult> {
  const res = await fetch(`/api/games/${id}`, { credentials: "same-origin" });
  if (!res.ok) throw new Error(`Couldn't load the game (${res.status})`);
  return (await res.json()) as DibsGameResult;
}

/** Start a day's Daily: its grid, or "finished" if you've already played it. */
export async function startDaily(day: string): Promise<{ grid: PublicGrid; number: number } | "finished"> {
  await ensureSession();
  const res = await fetch(`/api/dibs/daily/${day}/start`, { method: "POST", credentials: "same-origin" });
  if (res.status === 409) return "finished";
  if (!res.ok) throw new Error(`Couldn't start (${res.status})`);
  return (await res.json()) as { grid: PublicGrid; number: number };
}

/** Save a finished Daily. "finished" means it was already saved (say, from another tab). */
export async function finishDaily(day: string, words: string[]): Promise<"saved" | "finished"> {
  const res = await fetch(`/api/dibs/daily/${day}/finish`, {
    method: "POST",
    credentials: "same-origin",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ words }),
  });
  if (res.status === 409) return "finished";
  if (!res.ok) throw new Error(`Couldn't save (${res.status})`);
  return "saved";
}

/** A Daily in progress, kept in this browser so a reload carries on: when the clock started, and the words found. */
export interface DailyProgress {
  startedAt: number;
  found: string[];
}

const progressKey = (day: string) => `dibs:daily:${day}`;

export function loadProgress(day: string): DailyProgress | null {
  try {
    const raw = localStorage.getItem(progressKey(day));
    return raw ? (JSON.parse(raw) as DailyProgress) : null;
  } catch {
    return null;
  }
}

export function saveProgress(day: string, progress: DailyProgress | null): void {
  try {
    if (progress) localStorage.setItem(progressKey(day), JSON.stringify(progress));
    else localStorage.removeItem(progressKey(day));
  } catch {
    // Blocked storage: a reload starts the clock again, that's all.
  }
}

/** Your games with friends, and how often you came 1st, 2nd and 3rd. */
export async function fetchStats(): Promise<DibsStats> {
  await ensureSession();
  const res = await fetch("/api/dibs/stats", { credentials: "same-origin" });
  if (!res.ok) throw new Error(`Couldn't load your stats (${res.status})`);
  return (await res.json()) as DibsStats;
}
