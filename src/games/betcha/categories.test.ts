import { describe, expect, it } from "vitest";
import { CATEGORIES, checkAnswer, getCategory, totalOf } from "./categories";
import { nextFaceoff, perRound, scheduleFor, withNewcomer } from "./schedule";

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

  it("say when an answer could be more than one on the list", () => {
    const kind = (id: string, text: string) => checkAnswer(getCategory(id)!, text, []).kind;
    for (const name of ["bush", "George Bush", "Roosevelt", "Harrison", "adams", "Johnson"])
      expect(kind("presidents", name), name).toBe("vague");
    expect(kind("nba-teams", "Los Angeles")).toBe("vague");
    expect(kind("nfl-teams", "new york")).toBe("vague");
    expect(kind("states-n", "Dakota")).toBe("miss");
    for (const name of ["Teddy Roosevelt", "HW Bush", "W Bush", "Bush Senior"]) expect(kind("presidents", name), name).toBe("found");
    expect(kind("presidents", "Ben Franklin")).toBe("miss");
  });

  it("take anything in an open category, but not twice or blank", () => {
    const c = getCategory("open-things-that-are-yellow")!;
    expect(checkAnswer(c, "  a   tow truck ", [])).toEqual({ kind: "found", id: "a tow truck", label: "a tow truck" });
    expect(checkAnswer(c, "A Tow Truck!", ["a tow truck"])).toMatchObject({ kind: "repeat" });
    expect(checkAnswer(c, "  ?? ", [])).toEqual({ kind: "miss" });
  });

  it("know some answers in every open category, which count by themselves", () => {
    for (const c of CATEGORIES.filter((c) => !c.answers)) expect(c.known!.length, c.title).toBeGreaterThanOrEqual(40);
    const pizza = getCategory("open-pizza-toppings")!;
    // Any capitals, singular or plural, or another name.
    expect(checkAnswer(pizza, "MUSHROOM", [])).toEqual({ kind: "found", id: "mushroom", label: "MUSHROOM", known: true });
    expect(checkAnswer(pizza, "black olives", [])).toMatchObject({ id: "olive", known: true });
    expect(checkAnswer(pizza, "Jalapenos", [])).toMatchObject({ id: "jalapeno", known: true });
    expect(checkAnswer(pizza, "Sausages", ["sausage"])).toMatchObject({ kind: "repeat", label: "Sausage" });
    expect(checkAnswer(getCategory("open-things-in-a-kitchen")!, "glasses", [])).toMatchObject({ id: "glass", known: true });
    expect(checkAnswer(getCategory("open-things-that-come-in-pairs")!, "swan", [])).toMatchObject({ id: "swans", known: true });
    // A typo, part of a known answer, or something we don't know: the judge decides.
    const unknown = (id: string, text: string) => expect(checkAnswer(getCategory(id)!, text, [])).not.toHaveProperty("known");
    unknown("open-pizza-toppings", "Sausge");
    unknown("open-pizza-toppings", "Gummy bears");
    unknown("open-dog-breeds", "Retriever");
    unknown("open-fruits", "Glasses");
    unknown("open-words-that-rhyme-with-cat", "dog");
    // Near misses that are other real things.
    unknown("open-clothing", "Speakers");
    unknown("open-things-with-wheels", "Brain");
    unknown("open-tools", "Hummer");
    unknown("open-things-youd-take-to-the-beach", "Chopsticks");
    unknown("open-things-in-a-bedroom", "Sloth");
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
      expect(games[perRound(n)]).toEqual({ a: games[0].b, b: games[0].a, round: 1 });
    }
    expect(scheduleFor(["a"], 1)).toEqual([]);
  });

  it("has someone who joins face everyone, in the round that's on and the ones after it", () => {
    for (const [players, rounds, on] of [
      [["a", "b"], 1, 0],
      [["a", "b"], 3, 1],
      [["a", "b", "c"], 2, 0],
      [["a", "b", "c"], 3, 8],
    ] as const) {
      const before = scheduleFor([...players], rounds);
      const after = withNewcomer(before, on, "new", [...players], rounds);
      expect(after.slice(0, on + 1)).toEqual(before.slice(0, on + 1));
      // Everyone else's are all still there, in the same rounds.
      for (const p of before) expect(after).toContainEqual(p);
      const theirs = after.filter((p) => p.a === "new" || p.b === "new");
      const roundsLeft = rounds - before[on]!.round;
      expect(after).toHaveLength(before.length + roundsLeft * players.length);
      expect(new Set(theirs.map((p) => [p.a, p.b, p.round].sort().join())).size).toBe(roundsLeft * players.length);
      expect(after.map((p) => p.round)).toEqual(after.map((p) => p.round).sort());
      // Taking turns to bid first.
      expect(theirs.some((p) => p.a === "new") && theirs.some((p) => p.b === "new")).toBe(true);
    }
    // With four, nobody's in two in a row more than they have to be.
    const four = withNewcomer(scheduleFor(["a", "b", "c"], 1), 0, "d", ["a", "b", "c"], 1).map((p) => p.a + p.b);
    expect(four.slice(0, 2).join("")).toHaveLength(new Set(four.slice(0, 2).join("")).size);
  });

  it("skips face-offs with someone who's left", () => {
    const games = scheduleFor(["a", "b", "c"], 1); // a-b, c-a, b-c
    const here = (...ids: string[]) => ids.map((id) => ({ id }));
    expect(nextFaceoff(games, 1, here("a", "b", "c"))).toBe(1);
    expect(nextFaceoff(games, 1, here("b", "c"))).toBe(2);
    expect(nextFaceoff(games, 1, here("a", "b"))).toBe(-1);
    expect(nextFaceoff(games, 3, here("a", "b", "c"))).toBe(-1);
  });
});
