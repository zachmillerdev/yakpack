// The dailies' made-up players (bots.ts): their scores look like real players', only lower, and they
// count as players everywhere.
import { env } from "cloudflare:test";
import { beforeEach, describe, expect, it } from "vitest";
import { DAILY_GAMES } from "../src/games/list";
import { CATEGORIES } from "../src/games/slice/categories";
import type { DailyResults, DailyToday } from "../src/lib/apiTypes";
import { addDays, dailyDay } from "../src/lib/daily/daily";
import { addBots, botLists, botPlays, countPlays, EASY_TO_FINISH, FEWEST_BOTS, LIST_BOTS, MOST_BOTS, namedHer } from "./bots";
import { call, newGuest } from "./test/helpers";

/** Days each game's bots can play: the items, the range their middle total should be in, and a total none should pass. */
const DAYS: [game: string, itemIds: string[], middle: [number, number], best: number][] = [
  ["slice", ["populous-countries", "biggest-states", "spoken-languages", "olympic-golds", "visited-countries"], [165, 210], 500],
  ["ballpark", ["iq:130", "iq:115", "iq:120", "iq:125", "iq:110"], [165, 206], 500],
  ["dibs", ["5-weather-82"], [50, 66], 400],
  ["wildcard", ["mammal", "bird", "fish", "reptile", "insect"], [95, 125], 500],
  ["her-name", ["singers", "letter-m", "scientists", "american", "born-1800s"], [65, 88], 500],
  ["offside", ["wins-only-defenders"], [500, 706], 2500],
];

const total = (scores: number[]) => scores.reduce((sum, s) => sum + s, 0);
const sortedTotals = (plays: number[][]) => plays.map(total).sort((a, b) => a - b);

describe("bot scores", () => {
  it("has bots for every game with a daily", () => {
    expect(DAYS.map(([game]) => game).sort()).toEqual(DAILY_GAMES.map((g) => g.slug).sort());
  });

  it.each(DAYS)("%s: about 100 whole scores, spread out, and lower than real players get", (game, itemIds, [low, high], best) => {
    const middles = [];
    for (let i = 0; i < 10; i++) {
      const plays = botPlays(game, `day ${i}`, itemIds)!;
      expect(plays.length).toBeGreaterThanOrEqual(FEWEST_BOTS);
      expect(plays.length).toBeLessThanOrEqual(MOST_BOTS);
      for (const scores of plays) {
        expect(scores).toHaveLength(itemIds.length);
        expect(scores.every((s) => Number.isInteger(s) && s >= 0)).toBe(true);
      }
      const totals = sortedTotals(plays);
      expect(totals.at(-1)).toBeLessThanOrEqual(best);
      expect(new Set(totals).size).toBeGreaterThan(15);
      middles.push(totals[Math.floor(totals.length / 2)]);
    }
    const middle = total(middles) / middles.length;
    expect(middle).toBeGreaterThan(low);
    expect(middle).toBeLessThan(high);
  });

  it("slice: hardly ever gets all 100, except in the few categories most people can finish", () => {
    /** The share of ten days' bots who got 100 in a category. */
    const perfect = (id: string) => {
      const scores = Array.from({ length: 10 }, (_, i) => botPlays("slice", `day ${i}`, [id])!.flat()).flat();
      return scores.filter((s) => s === 100).length / scores.length;
    };
    const ids = CATEGORIES.map((c) => c.id);
    const hard = ids.filter((id) => !EASY_TO_FINISH.has(id)).map(perfect);
    expect(total(hard) / hard.length).toBeLessThan(0.01);
    expect(Math.max(...hard)).toBeLessThan(0.03);
    for (const id of EASY_TO_FINISH) {
      expect(ids).toContain(id);
      expect(perfect(id)).toBeGreaterThan(0.03);
    }
  });

  it("is the same every time for a day, and different on another", () => {
    const play = (day: string) => botPlays("wildcard", day, ["mammal", "bird"]);
    expect(play("2026-12-28")).toEqual(play("2026-12-28"));
    expect(play("2026-12-28")).not.toEqual(play("2026-12-29"));
  });

  it("leaves out a day it can't play", () => {
    expect(botPlays("slice", "2026-12-28", ["no-such-category"])).toBeNull();
  });
});

describe("adding them", () => {
  const today = dailyDay();
  beforeEach(async () => {
    await env.DB.batch(["daily_bot_counts", "daily_counts", "daily_plays", "daily"].map((t) => env.DB.prepare(`DELETE FROM ${t}`)));
    // A past day, today, and one too far ahead.
    for (const [i, day] of [addDays(today, -30), today, addDays(today, 5)].entries())
      await env.DB.prepare("INSERT INTO daily (game, day, number, item_ids, created_at) VALUES ('dibs', ?, ?, '[\"5-weather-82\"]', 0)")
        .bind(day, i + 1)
        .run();
  });

  const saved = async () =>
    (await env.DB.prepare("SELECT day, SUM(n) AS n FROM daily_bot_counts WHERE slot = -1 GROUP BY day ORDER BY day").all()).results;

  it("fills past days and today, once", async () => {
    await addBots(env);
    const first = await saved();
    expect(first).toEqual([addDays(today, -30), today].map((day) => ({ day, n: botPlays("dibs", day, ["5-weather-82"])!.length })));
    await addBots(env);
    expect(await saved()).toEqual(first);
  });

  it("gives the first real player a Top %, and counts as players", async () => {
    await addBots(env);
    const bots = botPlays("dibs", today, ["5-weather-82"])!.length;
    const { cookie } = await newGuest();
    const get = async <T>(path: string) => (await (await call(path, { cookie })).json()) as T;
    expect((await get<DailyToday>("/api/dibs/daily")).players).toBe(bots);
    await call(`/api/dibs/daily/${today}/finish`, { method: "POST", cookie, body: JSON.stringify({ words: ["hail"] }) });

    const { players, play } = await get<DailyToday>("/api/dibs/daily");
    expect(players).toBe(bots + 1);
    // One word loses to all of them.
    expect(play!.top).toBe(100);
    const results = await get<Extract<DailyResults, { status: "finished" }>>(`/api/dibs/daily/${today}/results`);
    expect(total(results.counts.map(([, n]) => n))).toBe(bots + 1);
    const [game] = await get<{ topPercent: number }[]>("/api/me/games?type=dibs");
    expect(game.topPercent).toBe(100);
    const past = await get<{ day: string; play: { top: number } | null }[]>("/api/dibs/daily/leftovers");
    expect(past.find((d) => d.day === today)!.play!.top).toBe(100);
  });
});

it("makes Name them all lists that are mostly short, with a few very long", () => {
  const lists = botLists()
    .flatMap(([names, n]) => Array<number>(n).fill(names))
    .sort((a, b) => a - b);
  const at = (share: number) => lists[Math.floor(share * lists.length)];
  expect(lists).toHaveLength(LIST_BOTS);
  expect(lists[0]).toBe(1);
  expect(at(0.5)).toBeLessThan(12);
  expect(at(0.9)).toBeLessThan(65);
  expect(lists.at(-1)).toBeGreaterThan(200);
  // The average is well over the middle one: a long tail.
  expect(total(lists) / lists.length).toBeGreaterThan(1.7 * at(0.5));
});

it("names the Woman of the day now and then", () => {
  const days = Array.from({ length: 60 }, (_, i) => namedHer(`day ${i}`, 100));
  expect(total(days) / days.length).toBeGreaterThan(2);
  expect(total(days) / days.length).toBeLessThan(6);
});

it("counts each score in each slot, with the total in -1", () => {
  expect(
    countPlays([
      [10, 20],
      [20, 10],
    ]),
  ).toEqual([
    [-1, 30, 2],
    [0, 10, 1],
    [1, 20, 1],
    [0, 20, 1],
    [1, 10, 1],
  ]);
});
