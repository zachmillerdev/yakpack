import { describe, expect, it } from "vitest";
import type { ScoreCounts } from "../../../lib/daily/daily";
import { standing } from "./standing";

const three: ScoreCounts = [
  [334, 1],
  [179, 1],
];

describe("your rank in Name them all", () => {
  it("counts the longer lists, and what it takes to pass the next one", () => {
    expect(standing(226, three)).toEqual({ rank: 2, players: 3, top: null, gap: { names: 109, label: "to pass #1" } });
    expect(standing(10, three)).toMatchObject({ rank: 3, gap: { names: 170, label: "to pass #2" } });
  });

  it("shares a rank between equal lists", () => {
    expect(standing(334, three)).toMatchObject({ rank: 1, gap: { names: 1, label: "to break the tie" } });
    // Two are tied for first, so passing them is passing #1.
    expect(standing(5, [[20, 2]])).toMatchObject({ rank: 3, gap: { names: 16, label: "to pass #1" } });
  });

  it("says how far ahead the first is, and nothing to compare for the only one", () => {
    expect(standing(400, three)?.gap).toEqual({ names: 66, label: "ahead of #2" });
    expect(standing(4, [])).toEqual({ rank: 1, players: 1, top: null, gap: null });
    expect(standing(0, three)).toBeNull();
  });

  it("gives a Top % from 10 players", () => {
    expect(standing(50, [[10, 8]])?.top).toBeNull();
    expect(standing(50, [[10, 9]])?.top).toBe(1);
    expect(
      standing(50, [
        [10, 15],
        [90, 5],
      ])?.top,
    ).toBe(25);
  });
});
