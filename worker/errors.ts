// POST /api/errors: a page's crash (src/lib/errors.ts), written to the Worker's logs with its own errors. Read them
// with scripts/errors.mjs. Anyone can send anything here, so whatever reads the logs must treat it as untrusted text.
import type { Env } from "./env";

const MAX_BYTES = 10_000;

/** "Chrome 143 on Android": enough to reproduce a bug, too little to tell people apart. */
export function browserName(userAgent: string): string {
  // (Edge, Opera and Samsung's browser say Chrome too.)
  const [, name, version] = /(Edg|OPR|SamsungBrowser|Firefox|FxiOS|CriOS)\/(\d+)/.exec(userAgent) ??
    /(Chrome)\/(\d+)/.exec(userAgent) ??
    /(Safari)/.exec(userAgent) ?? [undefined, "Other"];
  const os = /Web0S|SmartTV|Tizen/.test(userAgent)
    ? "TV"
    : ["iPhone", "iPad", "Android", "Windows", "Mac OS X", "Linux"].find((name) => userAgent.includes(name));
  const safari = name === "Safari" ? /Version\/(\d+)/.exec(userAgent)?.[1] : undefined;
  return [name, version ?? safari, os && `on ${os}`].filter(Boolean).join(" ");
}

export async function reportError(request: Request, env: Env): Promise<Response> {
  if (request.method !== "POST") return new Response(null, { status: 405 });
  if (request.headers.get("origin") !== new URL(request.url).origin) return new Response(null, { status: 403 });
  if (env.ERROR_LIMITER) {
    const ip = request.headers.get("cf-connecting-ip") ?? "unknown";
    const { success } = await env.ERROR_LIMITER.limit({ key: ip });
    if (!success) return new Response(null, { status: 429 });
  }
  if (Number(request.headers.get("content-length") ?? MAX_BYTES + 1) > MAX_BYTES) return new Response(null, { status: 413 });

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const text = (key: string, max: number) => (typeof body?.[key] === "string" ? body[key].slice(0, max) : "");
  const message = text("message", 300);
  if (!message) return new Response(null, { status: 400 });
  console.error({
    event: "browser_error",
    message,
    stack: text("stack", 2000),
    path: text("path", 100),
    build: text("build", 20),
    browser: browserName(request.headers.get("user-agent") ?? ""),
  });
  return new Response(null, { status: 204 });
}
