// Her name with friends: what's hidden until the reveal, which answers are taken, and what's saved. What every game's room does
// the same way is in rooms.test.ts.
import { env, runDurableObjectAlarm, runInDurableObject } from "cloudflare:test";
import { expect, test } from "vitest";
import { getCategory } from "../src/games/her-name/categories";
import type { HerNameFriendsResult } from "../src/lib/apiTypes";
import { previewFor } from "./previews";
import type { Room } from "./room";
import { roomByCode } from "./room-codes";
import type { RoomPlayer, RoomState } from "./room-server";
import { call, newGuest } from "./test/helpers";
import { join, newRoom, type Client } from "./test/rooms";

const stub = (code: string) => roomByCode(env, code);
const edit = (code: string, change: (room: RoomState<RoomPlayer> & Record<string, any>) => void) =>
  runInDurableObject(stub(code), (server) => change((server as unknown as Room).game!.room!));

/** Ann (the host) and Bob, in round 1. */
async function playing() {
  const code = await newRoom("her-name");
  const cookie = (await newGuest()).cookie;
  const ann = await join("her-name", code, "Ann", cookie);
  const bob = await join("her-name", code, "Bob", (await newGuest()).cookie);
  for (const p of [ann, bob]) p.send({ type: "ready", ready: true });
  await expect.poll(() => ann.room?.ready.startsAt).toBeTruthy();
  await edit(code, (room) => (room.startingAt = Date.now() - 1));
  await runDurableObjectAlarm(stub(code));
  await expect.poll(() => bob.room!.phase).toBe("round");
  return { code, ann, bob, cookie };
}

const ADA = { woman: 7259, name: "Ada Lovelace", points: 20 };
const HEDY = { woman: 49034, name: "Hedy Lamarr", points: 35 };
const answer = (p: Client, named: object, index = p.room!.index as number) => p.send({ type: "answer", index, ...named });

test("nobody else is sent who you named, or for how much, until the reveal", async () => {
  const { ann, bob } = await playing();
  answer(ann, HEDY);
  await expect.poll(() => bob.room!.players[0].answered).toBe(true);
  await expect.poll(() => ann.room!.mine).toEqual(HEDY);
  expect(JSON.stringify(bob.messages)).not.toContain("Hedy");
  expect(bob.room!).toMatchObject({ mine: null, answers: [] });
  answer(bob, ADA);
  await expect.poll(() => bob.room!.phase).toBe("reveal");
  expect(bob.room!.answers).toEqual([
    { playerId: ann.you, named: HEDY },
    { playerId: bob.you, named: ADA },
  ]);
  expect(bob.room!.players.map((p: { score: number }) => p.score)).toEqual([35, 20]);
});

test("only the first answer counts, only for its own round, and only at a tier's points", async () => {
  const { ann, bob } = await playing();
  answer(ann, { ...HEDY, points: 99 });
  answer(ann, { ...HEDY, points: 0 });
  answer(ann, { ...HEDY, name: " " });
  answer(ann, { ...HEDY, woman: 1.5 });
  answer(ann, HEDY, 1);
  answer(ann, ADA);
  answer(ann, HEDY);
  answer(bob, HEDY);
  await expect.poll(() => bob.room!.phase).toBe("reveal");
  expect(bob.room!.answers[0].named).toEqual(ADA);
});

test("time runs out: no answer scores nothing", async () => {
  const { code, ann, bob } = await playing();
  answer(ann, HEDY);
  await expect.poll(() => ann.room!.mine).toBeTruthy();
  await edit(code, (room) => (room.deadline = Date.now() - 1));
  await runDurableObjectAlarm(stub(code));
  await expect.poll(() => bob.room!.phase).toBe("reveal");
  expect(bob.room!.answers[1]).toEqual({ playerId: bob.you, named: null });
  expect(bob.room!.players[1].score).toBe(0);
});

test("the end: the best answers once each, and every answer saved by name", async () => {
  const { ann, bob, cookie } = await playing();
  for (let round = 0; round < 5; round++) {
    await expect.poll(() => [bob.room!.phase, bob.room!.index]).toEqual(["round", round]);
    answer(ann, round ? ADA : HEDY);
    answer(bob, HEDY);
    await expect.poll(() => ann.room!.phase).toBe("reveal");
    ann.send({ type: "next" });
  }
  await expect.poll(() => ann.room!.gameId).toMatch(/^g_/);
  expect(ann.room!.best).toHaveLength(3);
  // Round 1's was both players'.
  expect(ann.room!.best[0]).toMatchObject({ ...HEDY, playerIds: [ann.you, bob.you] });
  expect(ann.room!.best[1]).toMatchObject({ ...HEDY, playerIds: [bob.you] });

  const game = (await (await call(`/api/games/${ann.room!.gameId}`, { cookie })).json()) as HerNameFriendsResult;
  expect(game).toMatchObject({ gameType: "her-name", mode: "friends" });
  expect(game.players).toEqual([
    { name: "Bob", score: 175, place: 1, isYou: false },
    { name: "Ann", score: 115, place: 2, isYou: true },
  ]);
  expect(game.rounds).toHaveLength(5);
  expect(game.rounds[1]!.answers).toEqual([
    { name: "Bob", woman: HEDY.woman, womanName: HEDY.name, points: 35, isYou: false },
    { name: "Ann", woman: ADA.woman, womanName: ADA.name, points: 20, isYou: true },
  ]);
  for (const r of game.rounds) expect(r.title).toBe(getCategory(r.category)!.title);
  // Its link says who won, not how a roll call went.
  const preview = await previewFor(new URL(`https://yakpack.fun/her-name/results/${ann.room!.gameId}`), env);
  expect(JSON.stringify(preview)).toContain("Bob won Her name with 175 points");
});
