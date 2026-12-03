// Serves the built site for the end-to-end tests (playwright.config.ts starts it): builds the app, makes a fresh local
// database with every migration, then runs the app and Worker together the way Cloudflare does. The Claude key is a
// stand-in, so no test can reach the real API with the one in .dev.vars.
import { execSync, spawn } from "node:child_process";
import { rmSync } from "node:fs";

const port = process.env.PORT ?? "8791";
const persist = ".wrangler/e2e";

rmSync(persist, { recursive: true, force: true });
execSync("npm run build", { stdio: "inherit" });
execSync(`npx wrangler d1 migrations apply DB --local --persist-to ${persist}`, {
  stdio: "inherit",
  env: { ...process.env, CI: "true" }, // no "are you sure?" prompt
});

const dev = spawn(
  "npx",
  [
    "wrangler",
    "dev",
    "--port",
    port,
    "--inspector-port",
    "9233",
    "--persist-to",
    persist,
    "--var",
    "ANTHROPIC_API_KEY:test-key",
    "--var",
    "GOOGLE_CLIENT_SECRET:test-secret",
  ],
  { stdio: "inherit" },
);
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => dev.kill(signal));
dev.on("exit", (code) => process.exit(code ?? 0));
