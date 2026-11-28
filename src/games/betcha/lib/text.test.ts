import { describe, expect, it } from "vitest";
import type { Faceoff, RoomView } from "../protocol";
import { judgeLine, judgeOf } from "./text";

const players = (...names: string[]) =>
  names.map((name, i) => ({
    id: `p${i + 1}`,
    name,
    isHost: i === 0,
    connected: true,
    score: 0,
    color: i,
    proved: 0,
    tried: 0,
    called: 0,
    bets: 0,
  }));

/** Ann (p1) hosts. A face-off between `a` and `b`, with `namer` and `caller` once someone's said "Prove it!". */
function setup(names: string[], a: string, b: string, more: Partial<Faceoff> = {}) {
  const room = { players: players(...names) } as RoomView;
  const fo = { a, b, namer: null, caller: null, judge: null, ...more } as Faceoff;
  return { room, fo };
}

describe("Who judges an open category", () => {
  it("is the host when they're sitting out, from the start", () => {
    const { room, fo } = setup(["Ann", "Bob", "Cy"], "p2", "p3");
    expect(judgeLine(room, fo)).toBe("Ann judges.");
    expect(judgeLine(room, fo, "p1")).toBe("You judge.");
    expect(judgeLine(room, fo, "p2")).toBe("Ann judges.");
  });

  it("depends on who names when the host is playing, until someone says Prove it", () => {
    const { room, fo } = setup(["Ann", "Bob", "Cy"], "p1", "p2");
    expect(judgeLine(room, fo)).toBe("Ann judges, or Cy if Ann names.");
    expect(judgeLine(room, fo, "p1")).toBe("You judge, or Cy if you name.");
    expect(judgeLine(room, fo, "p3")).toBe("Ann judges, or you if Ann names.");
    // Ann names: Cy (sitting out) judges. Ann calls it: Ann judges.
    expect(judgeLine(room, { ...fo, namer: "p1", caller: "p2" }, "p3")).toBe("You judge.");
    expect(judgeOf(room, { ...fo, namer: "p2", caller: "p1" })).toBe("p1");
  });

  it("is the one who says Prove it with nobody sitting out, and whoever the room picked once judging", () => {
    const { room, fo } = setup(["Ann", "Bob"], "p1", "p2");
    expect(judgeLine(room, fo)).toBe("Whoever says “Prove it!” judges.");
    expect(judgeLine(room, { ...fo, namer: "p1", caller: "p2" }, "p1")).toBe("Bob judges.");
    expect(judgeLine(room, { ...fo, namer: "p1", caller: "p2", judge: "p1" }, "p1")).toBe("You judge.");
  });
});
