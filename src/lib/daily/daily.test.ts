// Daily modes: dates in Central time, picking a day's items without recent repeats, and percentiles.
import { describe, expect, it } from "vitest";
import { CATEGORIES } from "../../games/slice/categories";
import { DAILY_CATEGORIES } from "../../games/slice/dailySettings";
import {
  REPEAT_WINDOW_DAYS,
  addDays,
  curveBandwidth,
  dailyDay,
  daysBetween,
  nextDailyAt,
  pickDailyItems,
  pickDailySlots,
  scoreCurve,
  streakLine,
  topBand,
  topPercent,
} from "./daily";

/** The same random numbers every run (mulberry32), so a failure can be reproduced. */
function rng(seed = 1): () => number {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const random = rng();

describe("days", () => {
  it("roll over at midnight Central, not UTC", () => {
    // 11:30 pm Central on Nov 14 is already Nov 15 in UTC.
    expect(dailyDay(Date.parse("2026-11-15T05:30:00Z"))).toBe("2026-11-14");
    expect(dailyDay(Date.parse("2026-11-15T06:00:00Z"))).toBe("2026-11-15");
    // Summer (daylight saving time): midnight Central is 05:00 UTC.
    expect(dailyDay(Date.parse("2026-07-04T04:59:00Z"))).toBe("2026-07-03");
    expect(dailyDay(Date.parse("2026-07-04T05:00:00Z"))).toBe("2026-07-04");
  });

  it("know when the next pie starts, in and out of daylight saving time", () => {
    expect(nextDailyAt(Date.parse("2026-11-15T18:00:00Z"))).toBe(Date.parse("2026-11-16T06:00:00Z"));
    expect(nextDailyAt(Date.parse("2026-07-04T18:00:00Z"))).toBe(Date.parse("2026-07-05T05:00:00Z"));
  });

  it("add up across months and years", () => {
    expect(addDays("2026-11-30", 1)).toBe("2026-12-01");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
    expect(daysBetween("2026-11-08", "2026-11-15")).toBe(7);
    expect(daysBetween("2026-11-15", "2026-11-08")).toBe(-7);
  });
});

describe("picking a day's items (Slice's categories here)", () => {
  const ids = CATEGORIES.map((c) => c.id);

  it("picks a day's worth of different categories", () => {
    const picked = pickDailyItems(ids, new Map(), DAILY_CATEGORIES);
    expect(picked).toHaveLength(DAILY_CATEGORIES);
    expect(new Set(picked).size).toBe(DAILY_CATEGORIES);
  });

  it(`never repeats a category from the last ${REPEAT_WINDOW_DAYS} days`, () => {
    // Simulate a few months of days: each one avoids the ones just before it.
    const days: string[][] = [];
    for (let d = 0; d < 120; d++) {
      const recent = new Map(
        days
          .slice(-REPEAT_WINDOW_DAYS)
          .flat()
          .map((id) => [id, 1]),
      );
      const picked = pickDailyItems(ids, recent, DAILY_CATEGORIES);
      for (const id of picked) expect(recent.has(id), `day ${d} repeated ${id}`).toBe(false);
      days.push(picked);
    }
  });

  it("only falls back on recent categories when there aren't enough fresh ones, the furthest away first", () => {
    for (let i = 0; i < 20; i++) {
      const picked = pickDailyItems(
        ["a", "b", "c", "d", "e"],
        new Map([
          ["a", 1],
          ["b", 9],
          ["c", 3],
        ]),
        3,
      );
      expect(picked.slice(0, 2).sort()).toEqual(["d", "e"]);
      expect(picked[2]).toBe("b");
    }
  });

  it("with too few items for the repeat window, spaces them out evenly instead of repeating yesterday's", () => {
    // Her name's case: 48 categories, 3 a day, so 16 days apart at best.
    const few = Array.from({ length: 48 }, (_, i) => `c${i}`);
    const days: string[][] = [];
    let closest = Infinity; // the fewest days between two uses of a category, once the first few weeks are past
    for (let d = 0; d < 200; d++) {
      const recent = new Map<string, number>();
      days
        .slice(-REPEAT_WINDOW_DAYS)
        .forEach((day, i, all) => day.forEach((id) => recent.set(id, Math.min(all.length - i, recent.get(id) ?? Infinity))));
      const picked = pickDailyItems(few, recent, 3);
      if (d >= 40) for (const id of picked) closest = Math.min(closest, recent.get(id) ?? Infinity);
      days.push(picked);
    }
    expect(closest).toBe(16);
  });

  it("never picks two from the same group, unless there's no other way", () => {
    const group = (id: string) => ({ a1: "a", a2: "a", a3: "a", b: "b" })[id];
    for (let i = 0; i < 50; i++) {
      const picked = pickDailyItems(["a1", "a2", "a3", "b", "c"], new Map(), 3, random, group);
      expect(picked.filter((id) => group(id) === "a")).toHaveLength(1);
    }
    expect(pickDailyItems(["a1", "a2"], new Map(), 2, random, group).sort()).toEqual(["a1", "a2"]);
  });

  it("keeps a day to one of each of an item's groups, when it's in several", () => {
    // Topics a, b and c; the starred ones are also country lists.
    const group = (id: string) => [id[0], ...(id.endsWith("*") ? ["countries"] : [])];
    for (let i = 0; i < 50; i++) {
      const picked = pickDailyItems(["a*", "b*", "c*", "a", "b", "c"], new Map(), 3, random, group);
      expect(new Set(picked.map((id) => id[0])).size).toBe(3);
      expect(picked.filter((id) => id.endsWith("*")).length).toBeLessThanOrEqual(1);
    }
  });
});

describe("picking a day's items in set places (Her name: easy, medium, hard)", () => {
  const ids = ["e1", "e2", "m1", "m2", "h1", "h2"];
  const slot = (id: string) => "emh".indexOf(id[0]);

  it("fills each place from its own items, in order", () => {
    for (let i = 0; i < 20; i++) expect(pickDailySlots(ids, new Map(), 3, slot).map((id) => id[0])).toEqual(["e", "m", "h"]);
  });

  it("leaves out recent items, and groups already in the day", () => {
    const recent = new Map([
      ["e1", 2],
      ["m2", 5],
    ]);
    const group = (id: string) => ({ e2: "music", m1: "music" })[id];
    // e2 is the only fresh easy one; m1 shares its group, so the medium is m2 even though it's recent.
    expect(pickDailySlots(ids, recent, 3, slot, random, group).slice(0, 2)).toEqual(["e2", "m2"]);
  });

  it("fills the places together, so a later one isn't left with only a recent item that fits", () => {
    // Fresh: e1 and e2, m1, h1. Filling a place at a time could pick e1 first, which leaves m1 (the only fresh
    // medium) clashing; picking the day together always finds e2, m1, h1.
    const recent = new Map([
      ["m2", 5],
      ["h2", 5],
    ]);
    const group = (id: string) => ({ e1: "music", m1: "music" })[id];
    for (let i = 0; i < 20; i++) expect(pickDailySlots(ids, recent, 3, slot, random, group)).toEqual(["e2", "m1", "h1"]);
  });

  it("repeats a group rather than leave a place empty, and skips a place with nothing", () => {
    const group = () => "same";
    expect(pickDailySlots(["e1", "m1"], new Map(), 3, slot, random, group)).toEqual(["e1", "m1"]);
  });
});

describe("Top %", () => {
  it("the best score alone is Top 1%", () => {
    const counts: [number, number][] = [
      [900, 1],
      [500, 99],
    ];
    expect(topPercent(counts, 900)).toBe(1);
  });

  it("counts a tie as a win", () => {
    // 100 players: 10 ahead of a 30-way tie, 60 behind. You beat the 60 and tie the 29 others: 89 of 99, Top 10%.
    const counts: [number, number][] = [
      [100, 10],
      [80, 30],
      [20, 60],
    ];
    expect(topPercent(counts, 80)).toBe(10);
  });

  it("gives everyone tied for the best score Top 1%", () => {
    // 4 players, 3 of them on a perfect 100.
    expect(
      topPercent(
        [
          [100, 3],
          [40, 1],
        ],
        100,
      ),
    ).toBe(1);
    expect(
      topPercent(
        [
          [100, 3],
          [40, 1],
        ],
        40,
      ),
    ).toBe(100);
  });

  it("compares you with the others only (two players: win, tie, lose)", () => {
    expect(
      topPercent(
        [
          [90, 1],
          [50, 1],
        ],
        90,
      ),
    ).toBe(1);
    expect(topPercent([[70, 2]], 70)).toBe(1);
    expect(
      topPercent(
        [
          [90, 1],
          [50, 1],
        ],
        50,
      ),
    ).toBe(100);
  });

  it("the worst score is Top 100%", () => {
    expect(
      topPercent(
        [
          [900, 9],
          [10, 1],
        ],
        10,
      ),
    ).toBe(100);
  });

  it("is null for the only player, with nobody to compare against yet", () => {
    expect(topPercent([[612, 1]], 612)).toBeNull();
  });

  it("is green, yellow or red by thirds", () => {
    expect(topBand(18)).toBe("high");
    expect(topBand(50)).toBe("middle");
    expect(topBand(80)).toBe("low");
    expect(topBand(null)).toBe("high");
  });
});

describe("the curve", () => {
  it("shows two players far apart as two humps with a real dip between them", () => {
    const curve = scoreCurve(
      [
        [380, 1],
        [473, 1],
      ],
      1000,
    );
    const at = (x: number) => curve.reduce((best, p) => (Math.abs(p[0] - x) < Math.abs(best[0] - x) ? p : best))[1];
    expect(at(426)).toBeLessThan(0.5 * Math.min(at(380), at(473)));
  });

  it("smooths more for spread-out scores and less as players pile up, within 2–6% of the top score", () => {
    const few = curveBandwidth(
      [
        [200, 1],
        [800, 1],
      ],
      1000,
    );
    const many = curveBandwidth(
      [
        [450, 400],
        [500, 500],
        [550, 400],
      ],
      1000,
    );
    expect(few).toBeLessThanOrEqual(60);
    expect(many).toBeGreaterThanOrEqual(20);
    expect(many).toBeLessThan(few);
  });

  it("peaks at 1 where most scores are", () => {
    const curve = scoreCurve(
      [
        [300, 1],
        [600, 50],
        [900, 2],
      ],
      1000,
      40,
      100,
    );
    const peak = curve.reduce((best, p) => (p[1] > best[1] ? p : best));
    expect(peak[1]).toBe(1);
    expect(peak[0]).toBe(600);
  });
});

describe("streakLine", () => {
  it("leaves out whatever is 0", () => {
    expect(streakLine({ streak: 0, players: 0 })).toBe("");
    expect(streakLine({ streak: 0, players: 1234 })).toBe("1,234 played today");
    expect(streakLine({ streak: 3, players: 0 })).toBe("🔥 3-day streak");
    expect(streakLine({ streak: 3, players: 12 })).toBe("🔥 3-day streak · 12 played today");
  });
});
