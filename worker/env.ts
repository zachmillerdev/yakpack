/** Everything the Worker gets from Cloudflare (see wrangler.toml), plus the secrets. */
export interface Env {
  ANTHROPIC_API_KEY?: string;
  /** Sign in with Google (auth.ts): the app's client ID (in wrangler.toml) and secret (a Cloudflare secret). */
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  /** Only locally (.dev.vars): the address Google sends the browser back to, like http://localhost:8787. */
  SITE_ORIGIN?: string;
  MODEL?: string;
  GRADE_LIMITER?: RateLimit;
  ROOM_LIMITER?: RateLimit;
  USER_LIMITER?: RateLimit;
  HER_NAME_LIMITER?: RateLimit;
  BALLPARK_ROOMS: DurableObjectNamespace;
  SLICE_ROOMS: DurableObjectNamespace;
  DIBS_ROOMS: DurableObjectNamespace;
  OFFSIDE_ROOMS: DurableObjectNamespace;
  BETCHA_ROOMS: DurableObjectNamespace;
  /** The built React app (dist/), for serving its pages with their link previews (see previews.ts). */
  ASSETS: Fetcher;
  /** The site's database (D1). See migrations/ for its tables. */
  DB: D1Database;
}
