// Serves the built site for the end-to-end tests (playwright.config.ts starts it): builds the app, makes a fresh local
// database with every migration, then runs the app and Worker together the way Cloudflare does. The Claude key is a
// stand-in, so no test can reach the real API with the one in .dev.vars.
// With UPCOMING=1 (or a day, like 2026-12-28), today's dailies are the live site's for tomorrow (or that day): upcoming.mjs.
import { execSync, spawn } from "node:child_process";
import { rmSync, writeFileSync } from "node:fs";
import { accountsSql } from "./accounts.mjs";
import { fetchUpcoming, upcomingSql } from "./upcoming.mjs";

const port = process.env.PORT ?? "8791";
const persist = ".wrangler/e2e";
const { UPCOMING, UPCOMING_FROM } = process.env;
// First, so a failure comes before the slow part.
const coming = UPCOMING && (await fetchUpcoming({ day: UPCOMING === "1" ? undefined : UPCOMING, site: UPCOMING_FROM }));

rmSync(persist, { recursive: true, force: true });
execSync("npm run build", { stdio: "inherit" });
execSync(`npx wrangler d1 migrations apply DB --local --persist-to ${persist}`, {
  stdio: "inherit",
  env: { ...process.env, CI: "true" }, // no "are you sure?" prompt
});

/** @param {string} name @param {string} sql */
const runSql = (name, sql) => {
  const file = `${persist}/${name}.sql`;
  writeFileSync(file, sql);
  execSync(`npx wrangler d1 execute DB --local --persist-to ${persist} --file ${file} --yes`, { stdio: "inherit" });
};
runSql("accounts", accountsSql());

if (coming) {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Chicago" }).format(new Date());
  runSql("upcoming", upcomingSql(coming, today));
  console.log(`Today's dailies here are the live site's for ${coming.day}.`);
}

const dev = spawn(
  "npx",
  [
    "wrangler",
    "dev",
    "--port",
    port,
    "--local-protocol",
    process.env.PROTOCOL ?? "http",
    "--inspector-port",
    "9233",
    "--persist-to",
    persist,
    "--var",
    "ANTHROPIC_API_KEY:test-key",
    "--var",
    "GOOGLE_CLIENT_SECRET:test-secret",
    // Every room's countdowns, half a second each. And a Dibs room's round, so its test doesn't wait out a whole minute.
    "--var",
    "DIBS_ROUND_SECONDS:3",
    "--var",
    "ROOM_COUNTDOWN_MS:500",
  ],
  { stdio: "inherit" },
);
for (const signal of /** @type {const} */ (["SIGINT", "SIGTERM"])) process.on(signal, () => dev.kill(signal));
dev.on("exit", (code) => process.exit(code ?? 0));
