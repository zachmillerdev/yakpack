/** Everything the Worker gets from Cloudflare (see wrangler.toml), plus the secrets. */
export interface Env {
  ANTHROPIC_API_KEY?: string;
  /** Sign in with Google (auth.ts): the app's client ID (in wrangler.toml) and secret (a Cloudflare secret). */
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  /** Only locally (.dev.vars): the address Google sends the browser back to, like http://localhost:8787. */
  SITE_ORIGIN?: string;
  MODEL?: string;
  /**
   * Only in the end-to-end tests (e2e/serve.mjs): how long every countdown in a room lasts (milliseconds), and Wildcard's
   * reveals start on Faster.
   */
  ROOM_COUNTDOWN_MS?: string;
  /** Only in the end-to-end tests (e2e/serve.mjs): how long every Dibs room's round lasts, whatever the host picked. */
  DIBS_ROUND_SECONDS?: string;
  /** A GitHub token that can only write this repository's issues (claude-issue.ts). Only on the live site. */
  GITHUB_ISSUES_TOKEN?: string;
  GRADE_LIMITER?: RateLimit;
  ROOM_LIMITER?: RateLimit;
  USER_LIMITER?: RateLimit;
  HER_NAME_LIMITER?: RateLimit;
  ERROR_LIMITER?: RateLimit;
  LOOKUP_LIMITER?: RateLimit;
  VOTE_LIMITER?: RateLimit;
  FRIENDS_LIMITER?: RateLimit;
  FRIENDS_HOUSE_LIMITER?: RateLimit;
  BALLPARK_ROOMS: DurableObjectNamespace;
  SLICE_ROOMS: DurableObjectNamespace;
  DIBS_ROOMS: DurableObjectNamespace;
  OFFSIDE_ROOMS: DurableObjectNamespace;
  WILDCARD_ROOMS: DurableObjectNamespace;
  BETCHA_ROOMS: DurableObjectNamespace;
  HIVEMIND_ROOMS: DurableObjectNamespace;
  /** The built React app (dist/), for serving its pages with their link previews (see previews.ts). */
  ASSETS: Fetcher;
  /**
   * The site's database (D1). See migrations/ for its tables. In a request it's that request's session (db.ts), so
   * reads can come from a nearby copy; in rooms and the nightly cron it's the database itself.
   */
  DB: D1Database | D1DatabaseSession;
  /** In a request: run this after the response is sent (ctx.waitUntil), for writes nobody waits on. */
  later?: (work: Promise<unknown>) => void;
}

/** What Cloudflare passes in (wrangler.toml): the database itself, before a request opens its session on it. */
export interface Bindings extends Omit<Env, "DB" | "later"> {
  DB: D1Database;
}
