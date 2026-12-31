// A room's garden: the order its flowers grow in, and where each stands before and after a round.
import { expect, test } from "vitest";
import type { Answer, PublicPlayer } from "../protocol";
import { growSteps, placeOf, plants } from "./reveal";

const player = (id: string, score: number): PublicPlayer => ({
  id,
  name: id,
  score,
  isHost: false,
  connected: true,
  answered: false,
  color: 0,
});
const answer = (playerId: string, woman = 0, points = 0): Answer => ({
  playerId,
  named: woman ? { woman, name: `Woman ${woman}`, points } : null,
});

test("no answers first, then the fewest points up, and the same woman together", () => {
  const steps = growSteps([answer("a", 1, 100), answer("b", 2, 10), answer("c"), answer("d", 3, 10), answer("e", 2, 10), answer("f")]);
  expect(steps).toEqual([
    { playerIds: ["c", "f"], points: 0 },
    { playerIds: ["b", "e"], points: 10 },
    { playerIds: ["d"], points: 10 },
    { playerIds: ["a"], points: 100 },
  ]);
});

test("flowers start in the order before the round and end in the new one, ties staying put", () => {
  // Before: b 50, a 20, c 20. After: a 120, b 60, c 20.
  const garden = plants([player("a", 120), player("b", 60), player("c", 20)], [answer("a", 1, 100), answer("b", 2, 10), answer("c")]);
  expect(garden.plants.map((p) => [p.player.id, p.before, p.from, p.to])).toEqual([
    ["a", 20, 1, 0],
    ["b", 50, 0, 1],
    ["c", 20, 2, 2],
  ]);
});

test("the garden's scale is the same during a round and its reveal, so nothing gives the answers away", () => {
  const during = plants([player("a", 20), player("b", 50)], []);
  const after = plants([player("a", 120), player("b", 60)], [answer("a", 1, 100), answer("b", 2, 10)]);
  expect(after.full).toBe(during.full);
  expect(after.plants.map((p) => p.from)).toEqual([1, 0]);
  expect(during.plants.map((p) => p.player.id)).toEqual(["b", "a"]);
});

test("ties share a place", () => {
  const all = [player("a", 50), player("b", 50), player("c", 10)];
  expect(all.map((p) => placeOf(all, p))).toEqual([1, 1, 3]);
});
