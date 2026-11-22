// Which sounds a phone and a TV play as a Slice room changes: with a TV showing the room, phones only play what
// happens to you, and the TV plays everything.
import { renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { RoomView } from "../protocol";
import { useSliceSounds } from "./useSounds";

const played = vi.hoisted(() => [] as string[]);
vi.mock("../../../lib/sound", () => ({
  play: (name: string) => {
    played.push(name);
  },
  rightLength: () => 0.3,
}));

const player = (id: string, score = 0) => ({ id, name: id, isHost: id === "ann", connected: true, score, color: 0 });

function room(over: Partial<RoomView> = {}): RoomView {
  return {
    code: "KQTR",
    phase: "turns",
    settings: { rounds: 5, timer: 0, lives: 3 },
    players: [player("ann"), player("bob")],
    round: 0,
    totalRounds: 5,
    categoryCount: 300,
    category: null,
    order: ["ann", "bob"],
    turn: "ann",
    deadline: null,
    lives: { ann: 3, bob: 3 },
    wrongIds: [],
    roundPoints: {},
    log: [],
    skipped: null,
    canSkip: false,
    gameId: null,
    daily: null,
    screens: 0,
    ...over,
  };
}

/** The sounds played going from `before` to each of `after`, on Ann's phone (or a TV). */
function sounds(before: RoomView, after: RoomView[], tv = false): string[] {
  const { rerender } = renderHook(({ r }) => useSliceSounds(r, tv ? "" : "ann", tv), { initialProps: { r: before } });
  for (const r of after) rerender({ r });
  return [...played];
}

const bobRight = { log: [{ playerId: "bob", result: "right" as const, label: "India", points: 20 }], turn: "ann" };
const annWrong = { log: [{ playerId: "ann", result: "wrong" as const, label: "Peru", points: 0 }], turn: "bob", lives: { ann: 2, bob: 3 } };

beforeEach(() => {
  played.length = 0;
});

describe("Slice's sounds", () => {
  it("on a phone with no TV: everything, and your turn", () => {
    expect(sounds(room({ turn: "bob" }), [room(bobRight)])).toEqual(["right", "yourTurn"]);
  });

  it("on a phone with a TV: only your own guesses and turns", () => {
    expect(sounds(room({ turn: "bob", screens: 1 }), [room({ ...bobRight, screens: 1 })])).toEqual(["yourTurn"]);
    played.length = 0;
    expect(sounds(room({ screens: 1 }), [room({ ...annWrong, screens: 1 })])).toEqual(["heartbreak"]);
    played.length = 0;
    expect(sounds(room({ phase: "lobby", screens: 1 }), [room({ screens: 1 }), room({ phase: "reveal", screens: 1 })])).toEqual([]);
  });

  it("on the TV: everyone's guesses and the room's sounds, but never your turn", () => {
    expect(sounds(room({ phase: "lobby", screens: 1 }), [room({ screens: 1 }), room({ ...bobRight, screens: 1 })], true)).toEqual([
      "start",
      "right",
    ]);
  });

  it("at the end: how you did on a phone, a win on the TV", () => {
    const finished = room({ phase: "finished", players: [player("ann", 10), player("bob", 50)], screens: 1 });
    expect(sounds(room({ screens: 1 }), [finished])).toEqual(["gameOver"]);
    played.length = 0;
    expect(sounds(room({ screens: 1 }), [finished], true)).toEqual(["winner"]);
  });
});
