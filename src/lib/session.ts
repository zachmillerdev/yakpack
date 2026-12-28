// Who this browser is. The server makes a guest user (and its session cookie) only when one is needed, before the
// first save, so a visit that only looks around makes no one: ensureSession before anything that saves (joining a
// room, starting a Daily, voting), fetchMe to show who you are.
import type { Me } from "./apiTypes";
import { withTimeout } from "./timeout";

/** Who this browser is: null if it isn't anyone yet, undefined if the server didn't say. */
type Answer = Me | null | undefined;

let pending: Promise<Answer> | null = null;
let looked: Promise<Answer> | null = null;

/** POST /api/me once per page load: makes this browser a guest if it isn't anyone yet. Never throws, or waits forever. */
export function ensureSession(): Promise<Answer> {
  pending ??= ask("POST").then((me) => {
    if (me) looked = Promise.resolve(me);
    else pending = null; // Try again next time.
    return me;
  });
  return pending;
}

/** GET /api/me once per page load: who this browser is, or null if it isn't anyone yet (it makes no one). Undefined if it failed, and asked again next time. */
export function fetchMe(): Promise<Answer> {
  looked ??= (pending ?? ask("GET")).then((me) => {
    if (me === undefined) looked = null;
    return me;
  });
  return looked;
}

function ask(method: "GET" | "POST"): Promise<Answer> {
  return withTimeout((signal) => fetch("/api/me", { method, credentials: "same-origin", signal }))
    .then((res) => (res.ok ? (res.json() as Promise<Me | null>) : undefined))
    .catch(() => undefined);
}
