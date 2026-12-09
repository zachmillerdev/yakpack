// The daily modes on the server (daily.ts and the /api/:game/daily routes): picking days, plays, streaks and results.
import { env } from "cloudflare:test";
import { beforeEach, describe, expect, it } from "vitest";
import { ensureDays, finishPlayStatements, getDay, startPlay } from "./daily";
import { FAMILY_WINDOW, SLICE_DAILY, familyOf } from "./slice-daily";
import { getCategory } from "../src/games/slice/categories";
import { BALLPARK_DAILY, kindOf } from "./ballpark-daily";
import { REPEAT_WINDOW_DAYS, addDays, dailyDay } from "../src/lib/daily/daily";
import type { DailyLeftover, DailyOverview, DailyResults, DailyToday } from "../src/lib/apiTypes";
import { connect, getJson, newGuest } from "./test/helpers";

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

/** A finished play of `day` with these per-item scores, saved the way a room saves it. */
async function finish(game: string, day: string, userId: string, scores: number[]): Promise<void> {
  await ensureDays(env, game === "slice" ? SLICE_DAILY : BALLPARK_DAILY, day, 1);
  await env.DB.prepare("INSERT OR IGNORE INTO daily_plays (game, day, user_id, started_at, on_time) VALUES (?, ?, ?, ?, ?)")
    .bind(game, day, userId, Date.now(), day === today ? 1 : 0)
    .run();
  const total = scores.reduce((a, b) => a + b, 0);
  await env.DB.batch(finishPlayStatements(env, { game, day, userId, total, scores, gameId: null, finishedAt: Date.now() }));
}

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

describe("GET /api/:game/daily", () => {
  it("shows today's daily, before anyone has played", async () => {
    const guest = await newGuest();
    const body = await getJson<DailyToday>("/api/ballpark/daily", guest.cookie);
    expect(body).toMatchObject({ day: today, number: 1, players: 0, play: null, streak: 0 });
    expect(body.nextAt).toBeGreaterThan(Date.now());
    expect(await getJson<DailyToday>("/api/ballpark/daily")).toMatchObject({ day: today, play: null, streak: 0 });
  });

  it("shows your play, players and Top % once you've finished", async () => {
    const [me, a, b] = [await newGuest(), await newGuest(), await newGuest()];
    await ensureDays(env, SLICE_DAILY, today, 1);
    await startPlay(env, "slice", today, me.id);
    expect((await getJson<DailyToday>("/api/slice/daily", me.cookie)).play).toEqual({
      total: null,
      finished: false,
      top: null,
      gameId: null,
    });
    await finish("slice", today, a.id, [100, 100, 100, 100, 100]);
    await finish("slice", today, b.id, [0, 0, 0, 0, 0]);
    await finish("slice", today, me.id, [50, 50, 50, 50, 50]);
    const body = await getJson<DailyToday>("/api/slice/daily", me.cookie);
    expect(body.players).toBe(3);
    expect(body.play).toEqual({ total: 250, finished: true, top: 50, gameId: null });
    expect(body.streak).toBe(1);
  });

  it("counts a play only once, however often it's saved", async () => {
    const me = await newGuest();
    await finish("slice", today, me.id, [10, 10, 10, 10, 10]);
    await env.DB.batch(
      finishPlayStatements(env, {
        game: "slice",
        day: today,
        userId: me.id,
        total: 50,
        scores: [10, 10, 10, 10, 10],
        gameId: null,
        finishedAt: 1,
      }),
    );
    const n = await env.DB.prepare("SELECT n FROM daily_counts WHERE game = 'slice' AND day = ? AND slot = -1 AND score = 50")
      .bind(today)
      .first<number>("n");
    expect(n).toBe(1);
  });
});

describe("streaks", () => {
  const streak = async (cookie: string) => (await getJson<DailyToday>("/api/slice/daily", cookie)).streak;
  beforeEach(() => ensureDays(env, SLICE_DAILY, addDays(today, -5), 6));
  const playOnTime = (userId: string, day: string) =>
    env.DB.prepare(
      "INSERT INTO daily_plays (game, day, user_id, started_at, finished_at, total, on_time) VALUES ('slice', ?, ?, 1, 2, 100, 1)",
    )
      .bind(day, userId)
      .run();

  it("counts days in a row, up to today", async () => {
    const me = await newGuest();
    for (const n of [0, 1, 2]) await playOnTime(me.id, addDays(today, -n));
    expect(await streak(me.cookie)).toBe(3);
  });

  it("still counts up to yesterday while today's isn't done", async () => {
    const me = await newGuest();
    for (const n of [1, 2]) await playOnTime(me.id, addDays(today, -n));
    expect(await streak(me.cookie)).toBe(2);
  });

  it("starts again after a missed day, and doesn't count days played late", async () => {
    const me = await newGuest();
    for (const n of [0, 2, 3]) await playOnTime(me.id, addDays(today, -n));
    expect(await streak(me.cookie)).toBe(1);
    const other = await newGuest();
    await playOnTime(other.id, today);
    await env.DB.prepare(
      "INSERT INTO daily_plays (game, day, user_id, started_at, finished_at, total, on_time) VALUES ('slice', ?, ?, 1, 2, 100, 0)",
    )
      .bind(addDays(today, -1), other.id)
      .run();
    expect(await streak(other.cookie)).toBe(1);
  });
});

describe("today in every game (Yak Pack's home page)", () => {
  const overview = (cookie?: string) => getJson<DailyOverview>("/api/daily", cookie);

  it("lists each game's daily in Yak Pack's order, with whether you've played it", async () => {
    const me = await newGuest();
    await finish("slice", today, me.id, [50, 50, 50, 50, 50]);
    await ensureDays(env, BALLPARK_DAILY, today, 1);
    await startPlay(env, "ballpark", today, me.id);
    const body = await overview(me.cookie);
    expect(body.day).toBe(today);
    expect(body.games.map((g) => [g.game, g.status])).toEqual([
      ["slice", "finished"],
      ["ballpark", "started"],
      ["dibs", "not_played"],
      ["wildcard", "not_played"],
      ["her-name", "not_played"],
      ["offside", "not_played"],
    ]);
    expect(body.games.every((g) => g.number === 1)).toBe(true);
    expect(body.streak).toBe(1);
  });

  it("counts a streak of days with any daily finished on its day", async () => {
    const me = await newGuest();
    await finish("slice", addDays(today, -2), me.id, [10]);
    await finish("ballpark", addDays(today, -1), me.id, [10]);
    // Two the same day count once.
    await finish("slice", addDays(today, -1), me.id, [10]);
    expect((await overview(me.cookie)).streak).toBe(0); // (Played late: not on their days.)
    await env.DB.prepare("UPDATE daily_plays SET on_time = 1 WHERE user_id = ?").bind(me.id).run();
    expect((await overview(me.cookie)).streak).toBe(2);
  });

  it("works before you've played anything", async () => {
    const body = await overview();
    expect(body.games.map((g) => g.status)).toEqual(Array(6).fill("not_played"));
    expect(body.streak).toBe(0);
  });
});

describe("leftovers and results", () => {
  it("lists every day so far, newest first, with your plays and Top %", async () => {
    const [me, rival] = [await newGuest(), await newGuest()];
    await ensureDays(env, BALLPARK_DAILY, addDays(today, -2), 4);
    await finish("ballpark", addDays(today, -1), me.id, [90, 80]);
    await finish("ballpark", addDays(today, -1), rival.id, [10, 10]);
    await startPlay(env, "ballpark", today, me.id);
    const list = await getJson<DailyLeftover[]>("/api/ballpark/daily/leftovers", me.cookie);
    expect(list.map((d) => d.day)).toEqual([today, addDays(today, -1), addDays(today, -2)]);
    expect(list.map((d) => d.play)).toEqual([
      { total: null, finished: false, top: null, gameId: null },
      { total: 170, finished: true, top: 1, gameId: null },
      null,
    ]);
    const anonymous = await getJson<DailyLeftover[]>("/api/ballpark/daily/leftovers");
    expect(anonymous.every((d) => d.play === null)).toBe(true);
  });

  it("says whether you've played the game's daily before, for its How it works", async () => {
    const me = await newGuest();
    await ensureDays(env, BALLPARK_DAILY, addDays(today, -1), 2);
    const before = async () => {
      const r = await getJson<DailyResults>(`/api/ballpark/daily/${today}/results`, me.cookie);
      return r.status === "not_played" ? r.playedBefore : r.status;
    };
    expect(await before()).toBe(false);
    // Another game's doesn't count.
    await ensureDays(env, SLICE_DAILY, today, 1);
    await startPlay(env, "slice", today, me.id);
    expect(await before()).toBe(false);
    await startPlay(env, "ballpark", addDays(today, -1), me.id);
    expect(await before()).toBe(true);
  });

  it("gives a day's results by how far you've got", async () => {
    const [me, rival] = [await newGuest(), await newGuest()];
    const results = (day: string) => getJson<DailyResults>(`/api/ballpark/daily/${day}/results`, me.cookie);
    expect(await results(addDays(today, 1))).toEqual({ status: "not_found" });
    expect(await results(today)).toEqual({ status: "not_played", day: today, number: 1, playedBefore: false });
    await startPlay(env, "ballpark", today, me.id);
    expect(await results(today)).toEqual({ status: "in_progress", day: today, number: 1 });

    const scores = [100, 50, 0, 0, 25];
    await finish("ballpark", today, rival.id, [40, 40, 40, 40, 40]);
    await finish("ballpark", today, me.id, scores);
    const done = await results(today);
    if (done.status !== "finished") throw new Error(done.status);
    const ids = (await days("ballpark")).find((d) => d.day === today)!.ids;
    expect(done.total).toBe(175);
    expect(done.counts.sort((a, b) => a[0] - b[0])).toEqual([
      [175, 1],
      [200, 1],
    ]);
    expect(done.items.map((i) => i.id)).toEqual(ids);
    expect(done.items.map((i) => i.score)).toEqual(scores);
    expect(done.items[0].title).toBe(BALLPARK_DAILY.title(ids[0]));
    expect(done.items[0].counts.sort((a, b) => a[0] - b[0])).toEqual([
      [40, 1],
      [100, 1],
    ]);
  });
});

describe("playing a daily", () => {
  it("needs a session, and a day that's out", async () => {
    const guest = await newGuest();
    for (const [path, cookie] of [
      [`/api/slice/daily/${today}/ws`, undefined],
      [`/api/slice/daily/${addDays(today, 1)}/ws`, guest.cookie],
    ] as const) {
      const ws = await connect(path, cookie);
      expect(await ws.next((m) => m.type === "error")).toEqual({ type: "error", error: "no_room" });
    }
  });

  it("won't let you play a day you've finished", async () => {
    const guest = await newGuest();
    await finish("slice", today, guest.id, [1, 1, 1, 1, 1]);
    const ws = await connect(`/api/slice/daily/${today}/ws`, guest.cookie);
    expect(await ws.next((m) => m.type === "error")).toEqual({ type: "error", error: "finished" });
  });

  it("needs a WebSocket", async () => {
    const guest = await newGuest();
    const res = await getJson(`/api/slice/daily/${today}/ws`, guest.cookie);
    expect(res).toEqual({ error: "expected_websocket" });
  });
});
