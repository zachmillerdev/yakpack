// Helpers for Worker tests: requests to the Worker as a signed-in guest.
import { SELF } from "cloudflare:test";

const ORIGIN = "https://yakpack.fun";
const rand = () => Math.floor(Math.random() * 256);

/**
 * A request to the Worker, as the guest with `cookie` (if given). Each request comes from its own made-up address
 * unless it sets cf-connecting-ip, so the per-visitor rate limits only come into play when a test wants them.
 */
export function call(path: string, init: RequestInit & { cookie?: string } = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  if (init.cookie) headers.set("cookie", init.cookie);
  if (!headers.has("cf-connecting-ip")) headers.set("cf-connecting-ip", `10.${rand()}.${rand()}.${rand()}`);
  return SELF.fetch(`${ORIGIN}${path}`, { ...init, headers });
}

/** GET a JSON API, as `cookie`. */
export async function getJson<T = unknown>(path: string, cookie?: string): Promise<T> {
  const res = await call(path, { cookie });
  return (await res.json()) as T;
}

/** A new guest: their id and the session cookie to send as them. */
export async function newGuest(): Promise<{ id: string; cookie: string }> {
  const res = await call("/api/me", { method: "POST" });
  const setCookie = res.headers.getSetCookie().find((c) => c.startsWith("yak_session=")) ?? "";
  const { id } = (await res.json()) as { id: string };
  return { id, cookie: setCookie.split(";")[0] };
}

/** A WebSocket client: every message it gets, and a way to wait for the next one that matches. */
