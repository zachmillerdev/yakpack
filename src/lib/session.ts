// Who this browser is. The server makes a guest user (and its session cookie) only when one is needed, before the
// first save, so a visit that only looks around makes no one: ensureSession before anything that saves (joining a
// room, starting a Daily, voting), fetchMe to show who you are.
import type { Me } from "./apiTypes";
import { withTimeout } from "./timeout";

let pending: Promise<Me | null> | null = null;
let looked: Promise<Me | null> | null = null;

/** POST /api/me once per page load: makes this browser a guest if it isn't anyone yet. Never throws, or waits forever. */
export function ensureSession(): Promise<Me | null> {
  pending ??= ask("POST").then((me) => {
    if (me) looked = Promise.resolve(me);
    else pending = null; // Try again next time.
    return me;
  });
  return pending;
}

/** GET /api/me once per page load: who this browser is, or null if it isn't anyone yet (it makes no one). */
export function fetchMe(): Promise<Me | null> {
  looked ??= pending ?? ask("GET");
  return looked;
}

function ask(method: "GET" | "POST"): Promise<Me | null> {
  return withTimeout((signal) => fetch("/api/me", { method, credentials: "same-origin", signal }))
    .then((res) => (res.ok ? (res.json() as Promise<Me | null>) : null))
    .catch(() => null);
}

/** Forget the results, so the next calls ask again (for tests). */
export function forgetSession(): void {
  pending = null;
  looked = null;
}
