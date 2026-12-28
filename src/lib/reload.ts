// Getting the site's latest version when this page turns out to be older than the server: a page left open in a tab
// across a deploy (phones keep tabs for days) runs the old code until it reloads.

const RELOADED_KEY = "yak-reloaded-for-new-version";

/**
 * Reload the page, unless it already reloaded for this in the last 10 seconds (then it's something a new version
 * doesn't fix, and reloading again would loop). Returns whether it's reloading.
 */
export function reloadForNewVersion(): boolean {
  try {
    const last = Number(sessionStorage.getItem(RELOADED_KEY));
    if (last && Date.now() - last <= 10_000) return false;
    sessionStorage.setItem(RELOADED_KEY, String(Date.now()));
    location.reload();
    return true;
  } catch {
    // Storage is off: don't risk reloading forever.
    return false;
  }
}

const TRIES_KEY = "yak-page-tries";
/** Seconds before each try at a page whose code didn't load, after the first reload. */
const WAITS = [3, 5, 10];
/** Tries longer ago than this were for something else. */
const FORGET_MS = 60_000;

/** How many of WAITS this tab has just been through (all of them, if it can't tell). */
export function nextTry(): number {
  try {
    const { n, at } = JSON.parse(sessionStorage.getItem(TRIES_KEY) ?? "{}") as { n?: number; at?: number };
    return n && at && Date.now() - at < FORGET_MS ? n : 0;
  } catch {
    // Storage is off: don't risk reloading forever.
    return WAITS.length;
  }
}

/** How long to wait before reloading for the next try, or null once it has tried enough. */
export function nextWait(): number | null {
  const seconds = WAITS[nextTry()];
  return seconds === undefined ? null : seconds * 1000;
}

/** Reload for another try, and count it. */
export function tryAgain(): void {
  try {
    sessionStorage.setItem(TRIES_KEY, JSON.stringify({ n: Math.min(nextTry() + 1, WAITS.length), at: Date.now() }));
  } catch {
    // (Then only the button gets here.)
  }
  location.reload();
}
