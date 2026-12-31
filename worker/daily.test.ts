// Picking each game's daily days on the server (daily.ts): numbering, repeats and kinds.
import { env } from "cloudflare:test";
import { beforeEach, describe, expect, it } from "vitest";
import { ensureDays, getDay } from "./daily";
import { FAMILY_WINDOW, SLICE_DAILY, familyOf } from "./slice-daily";
import { getCategory } from "../src/games/slice/categories";
import { BALLPARK_DAILY, kindOf } from "./ballpark-daily";
import { HER_NAME_DAILY } from "./her-name-daily";
import { REPEAT_WINDOW_DAYS, addDays, dailyDay } from "../src/lib/daily/daily";

const today = dailyDay();

// Storage is shared by the tests in a file, so each starts with no dailies.
beforeEach(async () => {
  await env.DB.batch(["daily_counts", "daily_plays", "daily"].map((t) => env.DB.prepare(`DELETE FROM ${t}`)));
});
const days = async (game: string) =>
  (
    await env.DB.prepare("SELECT day, number, item_ids FROM daily WHERE game = ? ORDER BY day").bind(game).all<{
      day: string;
      number: number;
      item_ids: string;
    }>()
  ).results.map((r) => ({ day: r.day, number: r.number, ids: JSON.parse(r.item_ids) as string[] }));

describe("picking days", () => {
  it("numbers days from #1, one more each day, and picks each day's items", async () => {
    const start = addDays(today, -40);
    await ensureDays(env, SLICE_DAILY, start, 5);
    const picked = await days("slice");
    expect(picked.map((d) => [d.day, d.number])).toEqual([0, 1, 2, 3, 4].map((i) => [addDays(start, i), i + 1]));
    for (const d of picked) {
      expect(d.ids).toHaveLength(SLICE_DAILY.perDay);
      expect(new Set(d.ids).size).toBe(d.ids.length);
      // A different topic for each of the day's categories, and at most one pick list of countries.
      expect(new Set(d.ids.map((id) => getCategory(id)?.topic)).size).toBe(d.ids.length);
      expect(d.ids.filter((id) => getCategory(id)?.list === "country").length).toBeLessThanOrEqual(1);
    }
    // Later days carry on the numbering, even after a gap.
    await ensureDays(env, SLICE_DAILY, addDays(start, 10), 1);
    expect((await days("slice")).at(-1)).toMatchObject({ day: addDays(start, 10), number: 11 });
  });

  it("never changes a day that's already picked", async () => {
    const day = addDays(today, -60);
    await ensureDays(env, SLICE_DAILY, day, 1);
    const before = await days("slice");
    await ensureDays(env, SLICE_DAILY, addDays(day, -1), 3);
    const after = await days("slice");
    expect(after.find((d) => d.day === day)).toEqual(before.find((d) => d.day === day));
  });

  it(`doesn't repeat an item within ${REPEAT_WINDOW_DAYS} days`, async () => {
    const start = addDays(today, -100);
    await ensureDays(env, SLICE_DAILY, start, REPEAT_WINDOW_DAYS + 1);
    const ids = (await days("slice")).filter((d) => d.day >= start && d.day <= addDays(start, REPEAT_WINDOW_DAYS)).flatMap((d) => d.ids);
    expect(new Set(ids).size).toBe(ids.length);
  });

  // Fails too once there are too few categories left for it (a lot of them retired, say).
  it("doesn't repeat a Her name category within 16 days", async () => {
    await ensureDays(env, HER_NAME_DAILY, addDays(today, -200), 60);
    const picked = (await days("her-name")).map((d) => d.ids.map((id) => HER_NAME_DAILY.poolId!(id)));
    expect(picked).toHaveLength(60);
    const early = picked.flatMap((ids, i) =>
      ids.filter((id) => id !== "letter" && picked.slice(Math.max(0, i - 16), i).some((d) => d.includes(id))),
    );
    expect(early).toEqual([]);
  });

  it("gives Her name a first-name letter about once a week, a different one each time", async () => {
    await ensureDays(env, HER_NAME_DAILY, addDays(today, -200), 60);
    const letters = (await days("her-name")).flatMap((d, i) => d.ids.filter((id) => id.startsWith("letter-")).map((id) => ({ id, i })));
    expect(new Set(letters.map((l) => l.id)).size).toBe(letters.length);
    for (const [n, l] of letters.slice(1).entries()) expect(l.i - letters[n].i).toBeGreaterThan(5);
    expect(letters.length).toBeGreaterThanOrEqual(5);
  });

  it(`gives the Daily pie a family (countries, Spotify songs…) at most once every ${FAMILY_WINDOW + 1} days`, async () => {
    const start = addDays(today, -200);
    await ensureDays(env, SLICE_DAILY, start, 30);
    const picked = (await days("slice")).filter((d) => d.day >= start && d.day < addDays(start, 30));
    const last = new Map<string, number>();
    picked.forEach((d, i) => {
      const families = d.ids.flatMap((id) => familyOf(getCategory(id)!) ?? []);
      expect(new Set(families).size, `${d.day}: ${families}`).toBe(families.length);
      for (const f of families) {
        if (last.has(f)) expect(i - last.get(f)!, `${f} on ${d.day}`).toBeGreaterThan(FAMILY_WINDOW);
        last.set(f, i);
      }
    });
  });

  it("gives Ballpark's generated questions their own numbers for the day", async () => {
    const start = addDays(today, -200);
    await ensureDays(env, BALLPARK_DAILY, start, 30);
    const ids = (await days("ballpark")).flatMap((d) => d.ids);
    expect(ids.every((id) => BALLPARK_DAILY.itemIds().includes(BALLPARK_DAILY.poolId!(id)))).toBe(true);
    // A generated kind ("iq:") is never stored as itself, only as a real question ("iq:130").
    expect(ids.some((id) => id.endsWith(":"))).toBe(false);
  });

  it("gives each Ballpark day questions of 5 different kinds", async () => {
    // Every question, fixed or generated, has a kind to tell them apart.
    expect(BALLPARK_DAILY.itemIds().filter((id) => !kindOf(id))).toEqual([]);
    const start = addDays(today, -300);
    await ensureDays(env, BALLPARK_DAILY, start, 40);
    for (const d of await days("ballpark")) expect(new Set(d.ids.map(kindOf)).size).toBe(d.ids.length);
  });

  it("finds a day, picks today's if it's missing, and has nothing for the future", async () => {
    expect(await getDay(env, SLICE_DAILY, addDays(today, 1))).toBeNull();
    expect(await getDay(env, SLICE_DAILY, addDays(today, -365))).toBeNull();
    const row = await getDay(env, SLICE_DAILY, today);
    expect(row?.day).toBe(today);
    expect(row?.itemIds).toHaveLength(5);
  });
});
