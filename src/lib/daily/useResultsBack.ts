import { useLocation } from "react-router";

/**
 * The back link for a game's results page. Opened from a Daily's results ("See answers"), it goes back to them, named
 * after that Daily ("Daily pie #6"); DailyPage passes both in the link's state. Opened from a room's final score
 * ("Game summary"), it goes back to that room (`room` in the link's state, like "/slice?room=ABCD"), which rejoins it.
 * Otherwise it's `fallback`.
 */
export function useResultsBack(slug: string, fallback: { to: string; label: string }): { to: string; label: string } {
  const from = useLocation().state as { daily?: unknown; dailyName?: unknown; room?: unknown } | null;
  const room = typeof from?.room === "string" ? new RegExp(`^/${slug}\\?room=([A-Z]{4})$`).exec(from.room) : null;
  if (room) return { to: room[0], label: `Room ${room[1]}` };
  const page = typeof from?.daily === "string" && new RegExp(`^/${slug}/daily/[0-9-]+$`).test(from.daily) ? from.daily : null;
  if (!page) return fallback;
  return { to: page, label: typeof from?.dailyName === "string" ? from.dailyName : "Results" };
}
