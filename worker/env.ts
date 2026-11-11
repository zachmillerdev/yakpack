/** Everything the Worker gets from Cloudflare (see wrangler.toml), plus the API key secret. */
export interface Env {
  ANTHROPIC_API_KEY?: string;
  MODEL?: string;
  GRADE_LIMITER?: RateLimit;
  ROOM_LIMITER?: RateLimit;
  USER_LIMITER?: RateLimit;
  BALLPARK_ROOMS: DurableObjectNamespace;
  SLICE_ROOMS: DurableObjectNamespace;
  /** The site's database (D1). See migrations/ for its tables. */
  DB: D1Database;
}
