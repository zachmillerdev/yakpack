// Reading a game's dailies from the server (GET /api/<game>/daily…, see worker/index.ts), and sharing a result.
// Each game sets this up with its own DailyInfo (Slice's in src/games/slice/lib/dailyApi.ts).
import type { DailyLeftover, DailyResults, DailyToday } from "../apiTypes";
import { ensureSession } from "../session";
import { topBand, topPercent } from "./daily";

/** What the shared daily pages need to know about a game. */
export interface DailyInfo {
  /** The game's address: /api/<slug>/daily, /games/<slug>. */
  slug: "slice" | "ballpark";
  /** "Slice" */
  gameName: string;
  /** "Daily pie #142" */
  name: (number: number) => string;
  /** The best possible total. */
  max: number;
  /** The best possible score for one item (a category or a question). */
  itemMax: number;
  /** What one day's daily is called in sentences: "pie", "Daily". */
  noun: string;
  /** What each item is: "category", "question". */
  itemWord: string;
  /** The list of every day's daily: its title and address. */
  past: { label: string; path: string };
  /**
   * On the results page, side by side: stretch the summary card to the height of the item list. Right for a short
   * list (Slice's 5 categories); a long one (Ballpark's 10 questions) would leave the summary mostly empty.
   */
  evenCards: boolean;
}

async function get<T>(path: string): Promise<T> {
  await ensureSession();
  const res = await fetch(path, { credentials: "same-origin" });
  if (!res.ok) throw new Error(`${path}: ${res.status}`);
  return (await res.json()) as T;
}

export function dailyApi(info: DailyInfo) {
  const base = `/api/${info.slug}/daily`;
  const fetchResults = (day: string) => get<DailyResults>(`${base}/${day}/results`);
  return {
    fetchToday: () => get<DailyToday>(base),
    fetchLeftovers: () => get<DailyLeftover[]>(`${base}/leftovers`),
    fetchResults,
    /**
     * Share a finished daily: your score, Top %, and a square per item (green, yellow or red for how you did against
     * everyone). Uses the phone's share sheet where there is one, otherwise copies the text. Returns what happened.
     */
    async shareResults(day: string): Promise<"shared" | "copied" | "failed"> {
      try {
        const r = await fetchResults(day);
        if (r.status !== "finished") return "failed";
        const squares = r.items.map((c) => ({ high: "🟩", middle: "🟨", low: "🟥" })[topBand(topPercent(c.counts, c.score))]).join("");
        const top = topPercent(r.counts, r.total);
        const text = `${info.gameName} · ${info.name(r.number)}\n${r.total}/${info.max}${top != null ? ` · Top ${top}%` : ""}\n${squares}`;
        // The link goes inside the text: some apps only keep a shared `url` and drop the text.
        const message = `${text}\n${location.origin}/games/${info.slug}`;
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
    },
  };
}
