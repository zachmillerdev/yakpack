// Runs before each Worker test file: gives the test database (a fresh local D1 for every file) all the tables from
// migrations/.
import { applyD1Migrations, env } from "cloudflare:test";
import { beforeEach } from "vitest";
import { forgetMemos } from "../memo";

await applyD1Migrations(env.DB, env.TEST_MIGRATIONS);

// Caches in the Worker's memory (memo.ts) start empty for each test, since tests change the database under them.
beforeEach(forgetMemos);
