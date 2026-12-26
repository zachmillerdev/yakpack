// The live site's coming dailies (worker/upcoming.ts), as SQL that makes them the local copy's dailies for today. For
// playing tomorrow's before anyone else does: `UPCOMING=1 node e2e/serve.mjs` (serve.mjs uses this).
// It needs UPCOMING_TOKEN, in the environment or .env.logs. In Claude's cloud there's none: the cloud adds it to the
// request on its way out, so the run never sees it.
import { existsSync } from "node:fs";

/** Every game with a daily, as the `daily` table calls it. */
export const DAILY_GAMES = ["ballpark", "dibs", "her-name", "offside", "slice", "wildcard"];

const quote = (value) =>
  value == null ? "NULL" : typeof value === "number" && Number.isFinite(value) ? String(value) : `'${String(value).replaceAll("'", "''")}'`;

const insert = (table, row) => {
  const names = Object.keys(row);
  if (!names.every((n) => /^[a-z_]+$/.test(n))) throw new Error(`Unexpected columns for ${table}`);
  return `INSERT INTO ${table} (${names.join(", ")}) VALUES (${Object.values(row).map(quote).join(", ")});`;
};

/** `upcoming` (what the site answered), saved under `today`. */
export function upcomingSql(upcoming, today) {
  const missing = DAILY_GAMES.filter((game) => !upcoming.dailies.some((d) => d.game === game));
  if (missing.length) console.warn(`Not picked for ${upcoming.day}: ${missing.join(", ")}. The local copy will pick its own.`);
  return [
    ...upcoming.dailies.map(({ game, number, itemIds }) =>
      insert("daily", { game, day: today, number, item_ids: JSON.stringify(itemIds), created_at: 0 }),
    ),
    ...(upcoming.featured ? [insert("her_name_featured", { day: today, ...upcoming.featured })] : []),
  ].join("\n");
}

/** One coming day's dailies from the site (tomorrow's, unless `day` says another). */
export async function fetchUpcoming({ day, site = "https://yakpack.fun" } = {}) {
  if (existsSync(".env.logs")) process.loadEnvFile(".env.logs");
  const token = process.env.UPCOMING_TOKEN;
  const res = await fetch(`${site}/api/upcoming${day ? `?day=${day}` : ""}`, {
    headers: token ? { authorization: `Bearer ${token}` } : {},
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) throw new Error(`Couldn't get the coming dailies (${res.status}). Is UPCOMING_TOKEN set? See the README, "Scheduled runs".`);
  return res.json();
}
