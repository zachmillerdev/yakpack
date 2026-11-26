import { describe, expect, it } from "vitest";
import { CATEGORIES, checkAnswer, getCategory, totalOf } from "./categories";
import { scheduleFor, perRound } from "./schedule";

describe("Betcha categories", () => {
  it("have unique ids and enough answers to bid on", () => {
    expect(new Set(CATEGORIES.map((c) => c.id)).size).toBe(CATEGORIES.length);
    for (const c of CATEGORIES) if (c.answers) expect(c.answers.length, c.title).toBeGreaterThanOrEqual(7);
    expect(totalOf(getCategory("states-m")!)).toBe(8);
    expect(totalOf(getCategory("open-fruits")!)).toBeNull();
    expect(getCategory("states-two-words")!.answers!.map((s) => s.id)).not.toContain("DC");
  });

  it("check answers on a list: typos and short forms count, repeats and misses don't", () => {
    const c = getCategory("presidents")!;
    const found = checkAnswer(c, "lincoln", []);
    expect(found).toMatchObject({ kind: "found", label: "Abraham Lincoln" });
    expect(checkAnswer(c, "Abe Lincon", [found.kind === "found" ? found.id : ""])).toMatchObject({ kind: "repeat" });
    expect(checkAnswer(c, "Ben Franklin", [])).toEqual({ kind: "miss" });
    expect(checkAnswer(getCategory("countries-stan")!, "kazakstan", [])).toMatchObject({ kind: "found", label: "Kazakhstan" });
  });

  it("take anything in an open category, but not twice or blank", () => {
    const c = getCategory("open-things-that-are-yellow")!;
    expect(checkAnswer(c, "  a   banana ", [])).toEqual({ kind: "found", id: "a banana", label: "a banana" });
    expect(checkAnswer(c, "A Banana!", ["a banana"])).toMatchObject({ kind: "repeat" });
    expect(checkAnswer(c, "  ?? ", [])).toEqual({ kind: "miss" });
  });
});

describe("Betcha schedule", () => {
  it("pairs everyone once a round, swapping who bids first", () => {
    for (const n of [2, 3, 4]) {
      const ids = ["a", "b", "c", "d"].slice(0, n);
      const games = scheduleFor(ids, 2);
      expect(games).toHaveLength(perRound(n) * 2);
      const pairs = games.slice(0, perRound(n)).map((g) => [g.a, g.b].sort().join());
      expect(new Set(pairs).size).toBe((n * (n - 1)) / 2);
      expect(games[perRound(n)]).toEqual({ a: games[0].b, b: games[0].a });
    }
    expect(scheduleFor(["a"], 1)).toEqual([]);
  });
});
