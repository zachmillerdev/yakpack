/** A JSON answer. Never kept by browsers unless `extraHeaders` say so. */
export function json(data: unknown, status = 200, extraHeaders: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...extraHeaders },
  });
}

/**
 * Who's asking, for the per-visitor limits: their IP address, or for IPv6 its first half (/64), since one home or phone
 * gets all the addresses in it and could otherwise use a new one each time.
 */
export function visitorKey(request: Request): string {
  const ip = request.headers.get("cf-connecting-ip") ?? "unknown";
  if (!ip.includes(":")) return ip;
  const [start, end = ""] = ip.split("::");
  const first = start.split(":").filter(Boolean);
  const last = end.split(":").filter(Boolean);
  const zeros = ip.includes("::") ? Array<string>(Math.max(0, 8 - first.length - last.length)).fill("0") : [];
  return `${[...first, ...zeros, ...last]
    .slice(0, 4)
    .map((part) => parseInt(part, 16).toString(16))
    .join(":")}::/64`;
}

/** Whether this visitor has used up `limiter` for now (the limits are in wrangler.toml). `kind` keeps separate counts in one. */
export async function overLimit(limiter: RateLimit | undefined, request: Request, kind = ""): Promise<boolean> {
  return !!limiter && !(await limiter.limit({ key: kind + visitorKey(request) })).success;
}

/**
 * Headers for the app's pages: only the site's own scripts run, and no other site can show a page in a frame. Photos of
 * the Woman of the day come from Wikimedia. (`ws:` is for local use; older TV browsers don't count sockets as 'self'.)
 */
export const PAGE_SECURITY_HEADERS: Record<string, string> = {
  "content-security-policy": [
    "default-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https://*.wikimedia.org",
    "media-src 'self' data: blob:",
    "font-src 'self' data:",
    "connect-src 'self' ws: wss:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; "),
  "x-frame-options": "DENY",
  "x-content-type-options": "nosniff",
  "referrer-policy": "strict-origin-when-cross-origin",
};
