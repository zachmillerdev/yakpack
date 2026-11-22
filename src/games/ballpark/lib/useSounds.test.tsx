// Which sounds a phone and a TV play as a Ballpark room changes: with a TV showing the room, it plays the room's
// sounds and phones only play what happens to you.
import { renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { RoomView } from "../protocol";
import { useBallparkSounds } from "./useSounds";

const played = vi.hoisted(() => [] as string[]);
vi.mock("../../../lib/sound", () => ({
  play: (name: string) => {
    played.push(name);
  },
}));

const player = (id: string, score = 0) => ({ id, name: id, isHost: id === "ann", connected: true, score, answered: false, color: 0 });

function room(over: Partial<RoomView> = {}): RoomView {
  return {
    code: "KQTR",
    phase: "lobby",
    settings: { rounds: 5, timer: 30 },
    players: [player("ann")],
    round: 0,
    totalRounds: 5,
    question: null,
    deadline: null,
    yourGuess: null,
    yourPick: null,
    reveal: null,
    gameId: null,
    daily: null,
    screens: 0,
    ...over,
  };
}

/** The sounds played going through `rooms`, on Ann's phone (or a TV). */
function sounds(rooms: RoomView[], tv = false): string[] {
  const { rerender } = renderHook(({ r }) => useBallparkSounds(r, tv ? "" : "ann", tv), { initialProps: { r: rooms[0] } });
  for (const r of rooms.slice(1)) rerender({ r });
  return [...played];
}

const q = { id: "q", prompt: "?", unit: "count" as const };
const game = (screens: number) => [
  room({ screens }),
  room({ screens, players: [player("ann"), player("bob")] }),
  room({ screens, phase: "question", question: q }),
  room({ screens, phase: "question", question: q, yourGuess: 5 }),
  room({ screens, phase: "reveal", question: q }),
  room({ screens, phase: "question", round: 1, question: q }),
  room({ screens, phase: "finished", players: [player("ann", 10), player("bob", 50)] }),
];

beforeEach(() => {
  played.length = 0;
});

describe("Ballpark's sounds", () => {
  it("on a phone with no TV: everything", () => {
    expect(sounds(game(0))).toEqual(["join", "start", "lockIn", "next", "gameOver"]);
  });

  it("on a phone with a TV: only your own", () => {
    expect(sounds(game(1))).toEqual(["lockIn", "gameOver"]);
  });

  it("on the TV: the room's, and a win at the end", () => {
    expect(sounds(game(1), true)).toEqual(["join", "start", "next", "winner"]);
  });
});
