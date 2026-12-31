// A room's categories (roomCategories). Who's in each category: data.test.ts. The Daily's picking: worker/daily.test.ts.
import { describe, expect, test } from "vitest";
import { getCategory, roomCategories } from "./categories";
import { ROUND_COUNTS } from "./settings";

const groups = (id: string) => [getCategory(id)!.group ?? []].flat();

describe("a room's categories", () => {
  test.each(ROUND_COUNTS)("%i rounds: none twice, none retired, one letter at most, none from the same group", (count) => {
    for (let i = 0; i < 200; i++) {
      const game = roomCategories(count, []);
      expect(new Set(game).size).toBe(count);
      expect(game.filter((id) => !getCategory(id) || getCategory(id)!.retired)).toEqual([]);
      expect(game.filter((id) => id.startsWith("letter-")).length).toBeLessThanOrEqual(1);
      const all = game.flatMap(groups);
      expect(new Set(all).size, game.join()).toBe(all.length);
    }
  });

  test("three short games in a row share none", () => {
    let asked: string[] = [];
    for (let i = 0; i < 3; i++) {
      const game = roomCategories(5, asked);
      expect(game.filter((id) => asked.includes(id))).toEqual([]);
      asked = [...asked, ...game];
    }
  });

  test("goes on when everything's been seen", () => {
    let asked: string[] = [];
    for (let i = 0; i < 20; i++) {
      const game = roomCategories(15, asked);
      expect(new Set(game).size).toBe(15);
      asked = [...asked.filter((id) => !game.includes(id)), ...game];
    }
  });
});
