import { useLocation } from "react-router";

/**
 * The back link for a game's results page. Opened from a Daily's results ("See answers"), it goes back to them, named
 * after that Daily ("Daily pie #6"); DailyPage passes both in the link's state. Otherwise it's `fallback`.
 */
export function useBackToDaily(slug: string, fallback: { to: string; label: string }): { to: string; label: string } {
  const from = useLocation().state as { daily?: unknown; dailyName?: unknown } | null;
  const page = typeof from?.daily === "string" && new RegExp(`^/${slug}/daily/[0-9-]+$`).test(from.daily) ? from.daily : null;
  if (!page) return fallback;
  return { to: page, label: typeof from?.dailyName === "string" ? from.dailyName : "Results" };
}
