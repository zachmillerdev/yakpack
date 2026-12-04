// Whether this page is the site's latest version. A page left open across a deploy (phones keep tabs for days) runs
// the old code, whose games' data or room messages may no longer match the server's: before a daily or a room starts,
// it checks /version.json and reloads if a newer version is out.
import { reloadForNewVersion } from "./reload";
import { withTimeout } from "./timeout";

let checked: Promise<void> | null = null;

/**
 * Resolves once this page is known to be the latest version (or it can't tell: no answer, or a dev server without the
 * file); never resolves while reloading for a newer one. Checked once per page load.
 */
export function ensureLatestVersion(): Promise<void> {
  checked ??= withTimeout((signal) => fetch("/version.json", { cache: "no-store", signal }))
    .then((res) => (res.ok ? (res.json() as Promise<{ id?: unknown }>) : null))
    .catch(() => null)
    .then((live) => {
      if (typeof live?.id === "string" && live.id !== __BUILD_ID__ && reloadForNewVersion()) return new Promise<void>(() => {});
    });
  return checked;
}

/** Check again next time (for tests). */
export function forgetVersion(): void {
  checked = null;
}
