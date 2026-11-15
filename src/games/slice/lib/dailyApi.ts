// Reading Slice's daily pies from the server, and sharing a result.
import type { DailyLeftover, DailyResults, DailyToday } from "../../../lib/apiTypes";
import { ensureSession } from "../../../lib/session";
import { topBand, topPercent } from "../../../lib/daily/daily";

async function get<T>(path: string): Promise<T> {
  await ensureSession();
  const res = await fetch(path, { credentials: "same-origin" });
  if (!res.ok) throw new Error(`${path}: ${res.status}`);
  return (await res.json()) as T;
}

export const fetchToday = () => get<DailyToday>("/api/slice/daily");
export const fetchLeftovers = () => get<DailyLeftover[]>("/api/slice/daily/leftovers");
export const fetchResults = (day: string) => get<DailyResults>(`/api/slice/daily/${day}/results`);

/** "Today's pie #142" for today's, "Old pie #140" for an earlier one. */
export function pieName(number: number, isToday: boolean): string {
  return `${isToday ? "Today's pie" : "Old pie"} #${number}`;
}

/**
 * Share a finished pie: your score, Top %, and a square per category (green, yellow or red for how you did against
 * everyone). Uses the phone's share sheet where there is one, otherwise copies the text. Returns what happened.
 */
export async function shareResults(day: string, isToday: boolean): Promise<"shared" | "copied" | "failed"> {
  try {
    const r = await fetchResults(day);
    if (r.status !== "finished") return "failed";
    const squares = r.items.map((c) => ({ high: "🟩", middle: "🟨", low: "🟥" })[topBand(topPercent(c.counts, c.score))]).join("");
    const text = `Slice · ${pieName(r.number, isToday)}\n${r.total}/1000 · Top ${topPercent(r.counts, r.total)}%\n${squares}`;
    // The link goes inside the text: some apps only keep a shared `url` and drop the text.
    const message = `${text}\n${location.origin}/games/slice`;
    if (navigator.share) {
      try {
        await navigator.share({ text: message });
        return "shared";
      } catch (err) {
        if ((err as Error).name === "AbortError") return "shared";
      }
    }
    await navigator.clipboard.writeText(message);
    return "copied";
  } catch {
    return "failed";
  }
}
