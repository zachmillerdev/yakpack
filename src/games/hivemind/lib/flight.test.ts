import { describe, expect, it } from "vitest";
import { flight } from "./flight";

const facing = (frames: { transform: string }[]) => frames.map((f) => (f.transform.endsWith("scaleX(1)") ? 1 : -1));

describe("a bee's flight", () => {
  it("starts and ends where it's told, and never goes back in time", () => {
    const frames = flight([
      [10, 50],
      [60, 5],
      [120, 40],
    ]);
    expect(frames[0]).toEqual({ offset: 0, transform: "translate(10.0px, 50.0px) scaleX(1)" });
    expect(frames.at(-1)).toEqual({ offset: 1, transform: "translate(120.0px, 40.0px) scaleX(1)" });
    for (const [i, f] of frames.entries()) expect(f.offset).toBeGreaterThanOrEqual(frames[i - 1]?.offset ?? 0);
  });

  it("faces the way it's going", () => {
    const home = flight([
      [120, 40],
      [10, 50],
    ]);
    expect(new Set(facing(home))).toEqual(new Set([-1]));
    const thereAndBack = facing(
      flight([
        [0, 0],
        [100, 0],
        [0, 0],
      ]),
    );
    expect(thereAndBack[0]).toBe(1);
    expect(thereAndBack.at(-1)).toBe(-1);
  });

  it("stays put when there's nowhere to go", () => {
    for (const f of flight([
      [5, 5],
      [5, 5],
    ]))
      expect(f.offset).toBe(0);
  });
});
