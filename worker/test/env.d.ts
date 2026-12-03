// The bindings Worker tests get from `cloudflare:test`: the Worker's own (env.ts), plus the migrations that
// vite.config.ts reads for setup.ts.
import type { Bindings } from "../env";

declare global {
  namespace Cloudflare {
    interface Env extends Bindings {
      TEST_MIGRATIONS: { name: string; queries: string[] }[];
    }
  }
}
