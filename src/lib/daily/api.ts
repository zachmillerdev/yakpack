// Reading a game's dailies from the server (GET /api/<game>/daily…, see worker/daily-routes.ts), and sharing a result.
// Each game sets this up with its own DailyInfo (Slice's in src/games/slice/lib/dailyApi.ts).
import type { DailyGameSlug } from "../../games/list";
import type { DailyLeftover, DailyOverview, DailyResults, DailyToday } from "../apiTypes";
import { withTimeout } from "../timeout";
import { topBand, topPercent } from "./daily";

/** What the shared daily pages need to know about a game. */
export interface DailyInfo {
  /** The game's address: /api/<slug>/daily, /games/<slug>. */
  slug: DailyGameSlug;
  /** "Slice" */
  gameName: string;
  /** "Daily pie #142" */
  name: (number: number) => string;
  /** The best possible total, or null when there's no limit (Her name: the more names, the more points). */
  max: number | null;
  /** The best possible score for one item (a category or a question), or null when there's no limit. */
  itemMax: number | null;
  /** What one day's daily is called in sentences: "pie", "lineup". */
  noun: string;
  /** What each item is: "category", "question". */
  itemWord: string;
  /** The list of every day's daily: its title and address. */
  past: { label: string; path: string };
  /**
   * On the results page, side by side: stretch the summary card to the height of the item list. Right for a short
   * list (Slice's 5 categories); a long one would leave the summary mostly empty.
   */
  evenCards: boolean;
  /**
   * On the results page, the total alone with Top % right beside it (Offside: the question's chips, just above, say
   * what it counts), in place of the total with its unit or max and Top % at the far side.
   */
  bareScore?: boolean;
  /** What the total is counted in, for the results page ("goals"), in place of "points". */
  unit?: (r: Extract<DailyResults, { status: "finished" }>) => string;
  /** A small label over an item's title on the results page (Her name: how hard its round was), with its own class. */
  itemLabel?: (id: string) => { text: string; className?: string } | null;
  /** On a phone, leave the item list off the results page (the full game's page has it), so the Extra card is in view. */
  itemsOnDesktopOnly?: boolean;
  /** The results page's button to the full game ("See answers"). */
  answersLabel?: string;
  /** Where the results page's See answers goes, in place of the full game (Wildcard: every category's answers). */
  answersPath?: (day: string) => string;
  /** The share's line for the items, in place of a square each ("HR · 2B · K" for Ballpark): from your score in each. */
  shareItems?: (scores: number[]) => string;
  /** The whole share text above the link, in place of the usual (name, score and Top %, a square per item). */
  shareText?: (r: Extract<DailyResults, { status: "finished" }>, top: number | null) => Promise<string[]>;
  /**
   * How it works, shown before your first daily in this game (an icon and a line each), so its clock doesn't start
   * before you know the rules. Left out when the game has its own start screen (Her name) or no clock (Offside).
   */
  intro?: [icon: string, text: string][];
}

/**
 * The best possible total for one day's result: one item's best times the day's items when there's an item limit (so
 * a day with more items than today's, Ballpark's old 10-question lineups, keeps its own), else the game's max.
 */
export function dayMax(info: DailyInfo, r: { items: unknown[] }): number | null {
  return info.max == null ? null : info.itemMax != null && r.items.length ? info.itemMax * r.items.length : info.max;
}

/** The top of a score scale: the most possible, or with no limit, a little above the best score anyone's got. */
export function scaleMax(max: number | null, counts: [number, number][]): number {
  if (max != null) return max;
  const best = Math.max(10, ...counts.map(([s]) => s));
  const step = best <= 50 ? 10 : best <= 200 ? 25 : 50;
  return Math.ceil((best * 1.1) / step) * step;
}

/**
 * GET some JSON. A request that fails, or gets no answer within REQUEST_TIMEOUT_MS (a connection dropped during a
 * deploy, say), is tried once more before giving up, so a card never sits on "Loading…" for good.
 */
async function get<T>(path: string): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await withTimeout(async (signal) => {
        const res = await fetch(path, { credentials: "same-origin", signal });
        if (!res.ok) throw new Error(`${path}: ${res.status}`);
        return (await res.json()) as T;
      });
    } catch (err) {
      if (attempt >= 2) throw err;
    }
  }
}

/** Today's daily in every game, whether you've played each, and your streak (Yak Pack's Today's puzzles). */
export const fetchDailyOverview = () => get<DailyOverview>("/api/daily");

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
        const top = topPercent(r.counts, r.total);
        const max = dayMax(info, r);
        const score = max == null ? `${r.total} points` : `${r.total}/${max}`;
        const squares = info.shareItems
          ? info.shareItems(r.items.map((c) => c.score))
          : r.items.map((c) => ({ high: "🟩", middle: "🟨", low: "🟥" })[topBand(topPercent(c.counts, c.score))]).join("");
        const lines = info.shareText
          ? await info.shareText(r, top)
          : [`${info.gameName} · ${info.name(r.number)}`, `${score}${top != null ? ` · Top ${top}%` : ""}`, squares];
        const text = lines.join("\n");
        // The link goes inside the text: some apps only keep a shared `url` and drop the text.
        const message = `${text}\n${location.origin}/${info.slug}`;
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
