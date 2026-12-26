// The nightly run's look at the coming dailies (upcoming.ts): who may see them, and which days.
import { env } from "cloudflare:test";
import { beforeEach, expect, it } from "vitest";
import { DAYS_AHEAD, ensureDays } from "./daily";
import { SLICE_DAILY } from "./slice-daily";
import { call } from "./test/helpers";
import { upcoming, type Upcoming } from "./upcoming";
import { addDays, dailyDay } from "../src/lib/daily/daily";

const today = dailyDay();
const tomorrow = addDays(today, 1);
const ask = (query = "", token: string | null = "right", secret: string | undefined = "right") =>
  upcoming(new Request(`https://yakpack.fun/api/upcoming${query}`, { headers: token ? { authorization: `Bearer ${token}` } : {} }), {
    ...env,
    UPCOMING_TOKEN: secret,
  } as never);

beforeEach(async () => {
  await env.DB.batch(["daily_counts", "daily_plays", "daily", "her_name_featured"].map((t) => env.DB.prepare(`DELETE FROM ${t}`)));
  await ensureDays(env as never, SLICE_DAILY, today, DAYS_AHEAD + 1);
});

it("gives tomorrow's picks, or another day's in the coming week", async () => {
  const saved = await env.DB.prepare("SELECT number, item_ids FROM daily WHERE day = ?").bind(tomorrow).first<{
    number: number;
    item_ids: string;
  }>();
  const body = (await (await ask()).json()) as Upcoming;
  expect(body).toEqual({
    day: tomorrow,
    dailies: [{ game: "slice", number: saved!.number, itemIds: JSON.parse(saved!.item_ids) }],
    featured: null,
  });
  const last = addDays(today, DAYS_AHEAD);
  expect(((await (await ask(`?day=${last}`)).json()) as Upcoming).day).toBe(last);
});

it("gives Her name's Woman of the day too", async () => {
  await env.DB.prepare(
    "INSERT INTO her_name_featured (day, woman_id, category, name, summary, wiki_url, created_at) VALUES (?, 7186, 'x', 'Marie Curie', 'S', 'u', 1)",
  )
    .bind(tomorrow)
    .run();
  const { featured } = (await (await ask()).json()) as Upcoming;
  expect(featured).toMatchObject({ woman_id: 7186, name: "Marie Curie" });
  expect(featured).not.toHaveProperty("day");
});

it("doesn't exist for anyone else", async () => {
  expect((await ask("", null)).status).toBe(404);
  expect((await ask("", "wrong")).status).toBe(404);
  // No secret set: nothing gets in, not even an empty one.
  expect((await ask("", "undefined", "")).status).toBe(404);
  expect((await call("/api/upcoming", { headers: { authorization: "Bearer undefined" } })).status).toBe(404);
});

it("only has the days already picked", async () => {
  for (const day of [addDays(today, -1), addDays(today, DAYS_AHEAD + 1), "tomorrow"]) expect((await ask(`?day=${day}`)).status).toBe(404);
});
