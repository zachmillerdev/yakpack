import { describe, expect, it } from "vitest";
import { predictShared } from "./predict";

const room = {
  phase: "lobby",
  settings: { rounds: 5, timer: 30 },
  players: [
    { id: "ann", name: "Ann", connected: true },
    { id: "bob", name: "Bob", connected: true },
    { id: "cat", name: "Cat", connected: false },
  ],
  ready: { ready: ["bob"], waiting: ["ann"], min: 2, startsAt: null as number | null },
  screens: 1,
};

describe("what a tap does, before the room answers", () => {
  it.each([
    [
      { type: "settings", settings: { timer: 60 } },
      { settings: { rounds: 5, timer: 60 }, ready: { ready: [], waiting: ["ann", "bob"], min: 2, startsAt: null } },
    ],
    [{ type: "ready", ready: true }, { ready: { ready: ["bob", "ann"], waiting: [], min: 2, startsAt: null } }],
    [
      { type: "kick", playerId: "bob" },
      { players: [room.players[0], room.players[2]], ready: { ready: [], waiting: ["ann"], min: 2, startsAt: null } },
    ],
    [{ type: "rename", name: "Anna" }, { players: [{ id: "ann", name: "Anna", connected: true }, room.players[1], room.players[2]] }],
    [{ type: "dropScreens" }, { screens: 0 }],
  ])("%o", (msg, change) => {
    const after = predictShared(room, msg, "ann");
    expect(after).toEqual({ ...room, ...change });
    // The room's own state may have it in already: then there's nothing more to do.
    expect(predictShared(after, msg, "ann")).toBe(after);
  });

  it("taking ready back stops the 3-2-1", () => {
    const all = { ...room, ready: { ready: ["bob", "ann"], waiting: [], min: 2, startsAt: 123 } };
    expect(predictShared(all, { type: "ready", ready: false }, "ann").ready).toEqual({
      ready: ["bob"],
      waiting: ["ann"],
      min: 2,
      startsAt: null,
    });
  });

  it("goes back to the lobby after a game, and leaves the rest to the room", () => {
    const over = { ...room, phase: "over" };
    expect(predictShared(over, { type: "lobby" }, "ann")).toMatchObject({ phase: "lobby", ready: { ready: [] } });
    for (const type of ["next", "guess"]) expect(predictShared(over, { type }, "ann")).toBe(over);
  });
});
