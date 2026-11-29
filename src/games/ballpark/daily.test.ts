// Ballpark's Daily: which questions a day can have (worker/ballpark-daily.ts). Run with `npm test`.
import { describe, expect, it } from "vitest";
import { BALLPARK_DAILY } from "../../../worker/ballpark-daily";
import { REPEAT_WINDOW_DAYS, pickDailyItems } from "../../lib/daily/daily";
import { DAILY_QUESTIONS } from "./dailySettings";
import { TEMPLATES, resolveQuestion } from "./generated";
import { QUESTIONS } from "./questions";

const { itemIds, concrete, poolId, title } = BALLPARK_DAILY;

describe("Ballpark's Daily", () => {
  it("draws from every fixed question and each kind of generated one", () => {
    const pool = itemIds();
    expect(pool).toHaveLength(QUESTIONS.length + TEMPLATES.length);
    expect(new Set(pool).size).toBe(pool.length);
    for (const t of TEMPLATES) expect(pool).toContain(t.prefix);
  });

  it("turns a generated kind into a real question for the day, and back", () => {
    for (const t of TEMPLATES) {
      const id = concrete!(t.prefix, new Map());
      expect(id).not.toBe(t.prefix);
      expect(resolveQuestion(id), id).toBeDefined();
      expect(poolId!(id)).toBe(t.prefix);
    }
  });

  it("leaves fixed questions as they are", () => {
    const q = QUESTIONS[0];
    expect(concrete!(q.id, new Map())).toBe(q.id);
    expect(poolId!(q.id)).toBe(q.id);
    expect(title(q.id)).toBe(q.prompt);
  });

  it(`picks ${DAILY_QUESTIONS} real questions a day, none repeated within ${REPEAT_WINDOW_DAYS} days`, () => {
    // Simulate four months of days, the way worker/daily.ts picks them.
    const days: string[][] = [];
    for (let d = 0; d < 120; d++) {
      const recent = new Map(
        days
          .slice(-REPEAT_WINDOW_DAYS)
          .flat()
          .map((id) => [poolId!(id), 1]),
      );
      const picked = pickDailyItems(itemIds(), recent, DAILY_QUESTIONS).map((id) => concrete!(id, new Map()));
      expect(picked).toHaveLength(DAILY_QUESTIONS);
      for (const id of picked) {
        expect(resolveQuestion(id), id).toBeDefined();
        expect(recent.has(poolId!(id)), `day ${d} repeated ${id}`).toBe(false);
      }
      days.push(picked);
    }
  });
});
