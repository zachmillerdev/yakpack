import { useLocation } from "react-router";

/** A page's back link. `state`: carried along to the page it goes back to (see FROM_HOME). */
export interface BackLink {
  to: string;
  label: string;
  state?: unknown;
}

/**
 * The link state for opening a daily from Yak Pack's home page (Today's puzzles), so its back link and Leave go back
 * there rather than to the game's own page. It's passed on to the results page ("See answers") and back again.
 */
export const FROM_HOME = { from: "/" } as const;

/**
 * Where this page was opened from, as link state to pass on to the next page (so it can come back the same way):
 * FROM_HOME, or a game's list of past dailies (`{ from: "/slice/old-pies?page=2" }`). Null if neither.
 */
export function useFromState(): { from: string } | null {
  const state = useLocation().state as { from?: unknown } | null;
  const from = state?.from;
  return typeof from === "string" && from.startsWith("/") && !from.startsWith("//") ? { from } : null;
}

/** Whether this page was opened from Yak Pack's home page (its link state has FROM_HOME). */
export function useFromHome(): boolean {
  const state = useLocation().state as { from?: unknown } | null;
  return state?.from === FROM_HOME.from;
}

/**
 * The back link for a game's results page. Opened from a Daily's results ("See answers"), it goes back to them, named
 * after that Daily ("Daily pie #6"); DailyPage passes both in the link's state, with where the Daily was opened from
 * (useFromState), so its own back link still goes there. Otherwise it's `fallback`.
 */
export function useBackToDaily(slug: string, fallback: BackLink): BackLink {
  const from = useLocation().state as { daily?: unknown; dailyName?: unknown } | null;
  const fromState = useFromState();
  const page = typeof from?.daily === "string" && new RegExp(`^/${slug}/daily/[0-9-]+$`).test(from.daily) ? from.daily : null;
  if (!page) return fallback;
  return {
    to: page,
    label: typeof from?.dailyName === "string" ? from.dailyName : "Results",
    ...(fromState ? { state: fromState } : {}),
  };
}
