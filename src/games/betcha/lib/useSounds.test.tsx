// The sounds on the phone of whoever's proving it: each answer, one that doesn't count, and the judge's rulings.
import { renderHook } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import type { Faceoff, RoomView } from "../protocol";
import { useBetchaSounds, useMissSound } from "./useSounds";

const played = vi.hoisted(() => [] as [string, object | undefined][]);
vi.mock("../../../lib/sound", () => ({
  play: (name: string, options?: object) => played.push([name, options]),
  prepare: () => {},
}));

const stats = { score: 0, proved: 0, tried: 0, called: 0, bets: 0 };
const players = [
  { id: "p1", name: "Ann", isHost: true, connected: true, color: 0, ...stats },
  { id: "p2", name: "Bob", isHost: false, connected: true, color: 1, ...stats },
];
const LISTED = { id: "countries-b", title: "Countries starting with B", total: 17 };
const OPEN = { id: "pizza", title: "Pizza toppings", total: null };

const faceoff = (over: Partial<Faceoff> = {}): Faceoff => ({
  index: 0,
  count: 1,
  round: 0,
  a: "p1",
  b: "p2",
  category: LISTED,
  turn: null,
  bid: { by: "p1", n: 3 },
  maxBid: 17,
  namer: "p1",
  caller: "p2",
  bets: [],
  named: [],
  marks: [],
  judge: "p2",
  startsAt: null,
  deadline: Date.now() + 60_000,
  endedAt: null,
  result: null,
  ...over,
});

const view = (fo: Faceoff, screens: number): RoomView => ({
  code: "KQTR",
  phase: "naming",
  settings: { rounds: 1, minutes: 1 },
  players,
  faceoff: fo,
  schedule: [{ a: "p1", b: "p2" }],
  screens,
  revealDone: false,
});

/** Plays `from` then `to` through the hook, as phone `you` (with a TV when `screens` is 1), and returns what played. */
function sounds(from: Faceoff, to: Faceoff, { you = "p1", screens = 1 } = {}) {
  const { rerender } = renderHook(({ room }) => useBetchaSounds(room, you), { initialProps: { room: view(from, screens) } });
  played.length = 0;
  rerender({ room: view(to, screens) });
  return played;
}

beforeEach(() => {
  played.length = 0;
});

it("dings quietly on your phone for each answer when the TV has the room's sounds", () => {
  expect(sounds(faceoff(), faceoff({ named: ["Brazil"], marks: [true] }))).toEqual([["right", { volume: 0.4 }]]);
});

it("knocks instead for an answer waiting on the judge", () => {
  const open = faceoff({ category: OPEN });
  expect(sounds(open, { ...open, named: ["Ham"], marks: [null] })).toEqual([["lockIn", { volume: 0.4 }]]);
});

it("leaves the other players' phones quiet when there's a TV", () => {
  expect(sounds(faceoff(), faceoff({ named: ["Brazil"], marks: [true] }), { you: "p2" })).toEqual([]);
});

it("plays an answer once, at full volume, when there's no TV", () => {
  expect(sounds(faceoff(), faceoff({ named: ["Brazil"], marks: [true] }), { screens: 0 })).toEqual([["right", undefined]]);
});

it("plays the judge's rulings on your phone: a buzz when one's ruled out, a ding when one counts", () => {
  const open = faceoff({ category: OPEN, named: ["Ham", "Sand"], marks: [null, null] });
  expect(sounds(open, { ...open, marks: [null, false] })).toEqual([["notWord", undefined]]);
  expect(sounds(open, { ...open, marks: [true, null] })).toEqual([["right", undefined]]);
});

it("buzzes when your answer doesn't count, and not for other messages", () => {
  const { rerender } = renderHook(({ notice }) => useMissSound(notice), {
    initialProps: { notice: null as { at: number; miss?: boolean } | null },
  });
  rerender({ notice: { at: 1, miss: true } });
  rerender({ notice: { at: 2 } });
  expect(played).toEqual([["notWord", undefined]]);
});
