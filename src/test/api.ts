// A stand-in for the site's API, for tests: `fetch` answers from the routes a test sets up, and records every call.

type Reply = unknown | Response | ((request: ApiCall) => unknown | Response | Promise<unknown | Response>);

export interface ApiCall {
  method: string;
  /** The path with its query, like "/api/me/games?type=slice". */
  path: string;
  body: unknown;
}

const DEFAULT_ROUTES: Record<string, Reply> = {
  "GET /api/me": { id: "u_me", displayName: null, account: null },
  "POST /api/me": { id: "u_me", displayName: null, account: null },
};

let routes: Record<string, Reply> = { ...DEFAULT_ROUTES };

/** Every call the app has made since the test started. */
export const calls: ApiCall[] = [];

/**
 * Answer these routes, keyed "METHOD /path" (with the query, if the app sends one, or without it to match any
 * query). A reply is a JSON body, a Response, or a function of the call that gives either. Anything else is a 404.
 */
export function api(more: Record<string, Reply>): void {
  routes = { ...routes, ...more };
}

export function resetApi(): void {
  routes = { ...DEFAULT_ROUTES };
  calls.length = 0;
}

export async function fakeFetch(input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> {
  const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url, "http://localhost");
  const method = (init.method ?? "GET").toUpperCase();
  const path = url.pathname + url.search;
  let body: unknown = init.body ?? null;
  if (typeof body === "string") {
    try {
      body = JSON.parse(body);
    } catch {
      // Not JSON: keep the text.
    }
  }
  const call = { method, path, body };
  calls.push(call);
  const key = [`${method} ${path}`, `${method} ${url.pathname}`].find((k) => k in routes);
  if (!key) return new Response(JSON.stringify({ error: "not_found" }), { status: 404 });
  const route = routes[key];
  const reply = typeof route === "function" ? await (route as (c: ApiCall) => unknown)(call) : route;
  if (reply instanceof Response) return reply;
  return new Response(JSON.stringify(reply), { headers: { "content-type": "application/json" } });
}
