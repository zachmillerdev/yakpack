// Made-up accounts for the end-to-end tests, since they can't sign in through Google. serve.mjs puts them in its fresh
// database, each with a browser signed in to it. Signing out and deleting use an account up, so every try has its own.
import { createHash } from "node:crypto";

export const NAME = "Ann";
export const EMOJI_NAME = "🦬 Bo";
const TRIES = 20;

/** The session cookie's value for one account. @param {string} use @param {number} tryNumber */
export const tokenFor = (use, tryNumber) => `e2e-${use}-${tryNumber}`;

/** @param {string} token */
export const emailFor = (token) => `${token}@example.com`;

/** Every account, as SQL. */
export function accountsSql() {
  const uses = ["desktop", "phone"].flatMap((project) => ["out", "delete", "stuck", "emoji"].map((what) => `${project}-${what}`));
  const tokens = uses.flatMap((use) => Array.from({ length: TRIES }, (_, i) => tokenFor(use, i)));
  const now = Date.now();
  return tokens
    .flatMap((t) => [
      `INSERT INTO users (id, google_sub, email, account_name, created_at, last_seen_at) VALUES ('${t}', '${t}', '${emailFor(t)}', '${t.includes("emoji") ? EMOJI_NAME : NAME}', ${now}, ${now});`,
      `INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES ('${createHash("sha256").update(t).digest("hex")}', '${t}', ${now}, ${now + 86_400_000});`,
    ])
    .join("\n");
}
