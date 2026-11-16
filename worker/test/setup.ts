// Runs before each Worker test file: gives the test database (a fresh local D1 for every file) all the tables from
// migrations/.
import { applyD1Migrations, env } from "cloudflare:test";

await applyD1Migrations(env.DB, env.TEST_MIGRATIONS);
