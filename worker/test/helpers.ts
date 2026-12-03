// Helpers for Worker tests: requests to the Worker as a signed-in guest, and WebSocket clients for the rooms.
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
export interface Client {
  ws: WebSocket;
  messages: unknown[];
  send(msg: unknown): void;
  /** The first message (from now on, or already received and not yet taken) that matches. */
  next<T = Record<string, unknown>>(match: (m: Record<string, unknown>) => boolean, timeoutMs?: number): Promise<T>;
  closed: Promise<{ code: number; reason: string }>;
}

/** Open a WebSocket to the Worker at `path`, as `cookie`. */
export async function connect(path: string, cookie?: string): Promise<Client> {
  const res = await call(path, { cookie, headers: { Upgrade: "websocket" } });
  const ws = res.webSocket;
  if (!ws) throw new Error(`No WebSocket from ${path}: ${res.status} ${await res.text()}`);
  const messages: unknown[] = [];
  let taken = 0;
  const waiters = new Set<() => void>();
  let resolveClosed!: (v: { code: number; reason: string }) => void;
  const closed = new Promise<{ code: number; reason: string }>((r) => (resolveClosed = r));
  ws.accept();
  ws.addEventListener("message", (e) => {
    // (Everything is JSON apart from the answer to a ping.)
    const data = e.data as string;
    messages.push(data === "pong" ? data : JSON.parse(data));
    for (const w of waiters) w();
  });
  ws.addEventListener("close", (e) => resolveClosed({ code: e.code, reason: e.reason }));
  return {
    ws,
    messages,
    send: (msg) => ws.send(JSON.stringify(msg)),
    closed,
    next<T>(match: (m: Record<string, unknown>) => boolean, timeoutMs = 5000): Promise<T> {
      return new Promise<T>((resolve, reject) => {
        const look = () => {
          for (let i = taken; i < messages.length; i++) {
            const m = messages[i] as Record<string, unknown>;
            if (match(m)) {
              taken = i + 1;
              waiters.delete(look);
              clearTimeout(timer);
              resolve(m as T);
              return;
            }
          }
        };
        const timer = setTimeout(() => {
          waiters.delete(look);
          reject(new Error(`No matching message within ${timeoutMs}ms. Got: ${JSON.stringify(messages.slice(taken))}`));
        }, timeoutMs);
        waiters.add(look);
        look();
      });
    },
  };
}
