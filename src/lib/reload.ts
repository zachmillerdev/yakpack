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
