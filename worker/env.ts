/** Everything the Worker gets from Cloudflare (see wrangler.toml), plus the API key secret. */
export interface Env {
  ANTHROPIC_API_KEY?: string;
  MODEL?: string;
  GRADE_LIMITER?: RateLimit;
  ROOM_LIMITER?: RateLimit;
  BALLPARK_ROOMS: DurableObjectNamespace;
}
