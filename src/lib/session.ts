// Makes sure this browser has a session cookie (a guest user) before anything that needs one, like joining a
// Ballpark room, so the game can be saved to the visitor's history.
import type { Me } from "./apiTypes";
import { withTimeout } from "./timeout";

let pending: Promise<Me | null> | null = null;

/** Calls GET /api/me once per page load; later calls share the same result. Never throws, or waits forever. */
export function ensureSession(): Promise<Me | null> {
  pending ??= withTimeout((signal) => fetch("/api/me", { credentials: "same-origin", signal }))
    .then((res) => (res.ok ? (res.json() as Promise<Me>) : null))
    .catch(() => {
      pending = null; // Try again next time.
      return null;
    });
  return pending;
}

/** Forget the result, so the next call asks again (for tests). */
export function forgetSession(): void {
  pending = null;
}
