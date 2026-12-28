// Checks the live site's dailies for today and the next six days, for the nightly run: every game has one, every item in
// it still exists, and none came back too soon (week-problems.mjs). Says what's wrong, and exits with 1 if anything is.
//   node scripts/check-week.mjs
import { runnerImport } from "vite";
import { fetchUpcoming } from "../e2e/upcoming.mjs";
import { DAILY_GAMES } from "../src/games/list.ts";

/** Days picked by the time the nightly run starts: today's and the next six (the seventh is picked that evening). */
const DAYS = 7;

/** Loads the site's own code, the way its build does (Node alone can't). */
const load = async (path) => /** @type {Record<string, any>} */ ((await runnerImport(path)).module);

const { REPEAT_WINDOW_DAYS, addDays, dailyDay } = await load("./src/lib/daily/daily.ts");
const { weekProblems } = await load("./scripts/week-problems.mjs");
const games = {};
for (const { slug } of DAILY_GAMES) games[slug] = Object.values(await load(`./worker/${slug}-daily.ts`)).find((x) => x?.itemIds);

const today = dailyDay();
const wanted = Array.from({ length: REPEAT_WINDOW_DAYS + DAYS }, (_, i) => addDays(today, i - REPEAT_WINDOW_DAYS));
const days = [];
for (const day of wanted) days.push(await fetchUpcoming({ day }));

const found = weekProblems(days, games, today);
console.log(found.length ? found.join("\n") : `Every daily from ${today} to ${wanted.at(-1)} is fine.`);
if (found.length) process.exitCode = 1;
