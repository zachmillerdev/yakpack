// GET /api/upcoming?day=2026-12-28: one day's picked dailies, up to a week ahead, so the nightly run can play them on its
// own copy of the site before any player does (e2e/upcoming.mjs). And back as far as items can't repeat, so it can check
// that none do (scripts/check-week.mjs). Anyone can ask: seeing a daily early is fine.
import type { Env } from "./env";
import { DAYS_AHEAD } from "./daily";
import { DAY_PATTERN, REPEAT_WINDOW_DAYS, addDays, dailyDay } from "../src/lib/daily/daily";

export interface Upcoming {
  day: string;
  dailies: { game: string; number: number; itemIds: string[] }[];
  /** Her name's Woman of the day: her row in her_name_featured, less the day. */
  featured: Record<string, string | number | null> | null;
}

const notFound = () => new Response("Not found", { status: 404 });

export async function upcoming(request: Request, env: Env): Promise<Response> {
  const today = dailyDay();
  const day = new URL(request.url).searchParams.get("day") ?? addDays(today, 1);
  if (!DAY_PATTERN.test(day) || day < addDays(today, -REPEAT_WINDOW_DAYS) || day > addDays(today, DAYS_AHEAD)) return notFound();
  const [{ results }, woman] = await Promise.all([
    env.DB.prepare("SELECT game, number, item_ids FROM daily WHERE day = ? ORDER BY game")
      .bind(day)
      .all<{ game: string; number: number; item_ids: string }>(),
    env.DB.prepare("SELECT * FROM her_name_featured WHERE day = ?").bind(day).first<Record<string, string | number | null>>(),
  ]);
  const { day: _, ...featured } = woman ?? {};
  const body: Upcoming = {
    day,
    dailies: results.map((r) => ({ game: r.game, number: r.number, itemIds: JSON.parse(r.item_ids) as string[] })),
    featured: woman ? (featured as Upcoming["featured"]) : null,
  };
  return Response.json(body, { headers: { "cache-control": "no-store" } });
}
