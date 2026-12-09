// Wildcard (wildcard.ts): the Daily hand, picked by wildcard-daily.ts and saved by the browser.
import { env } from "cloudflare:test";
import { describe, expect, it } from "vitest";
import { WILDCARD_DAILY } from "./wildcard-daily";
import { parseRounds } from "./wildcard";
import { ensureDays } from "./daily";
import { getCategory, slotOf } from "../src/games/wildcard/categories";
import { dailyDay } from "../src/lib/daily/daily";
import type { DailyResults, DailyToday, WildcardFriendsResult, WildcardGameResult } from "../src/lib/apiTypes";
import type { RoomView } from "../src/games/wildcard/protocol";
import { call, connect, getJson, newGuest, type Client } from "./test/helpers";

const post = (path: string, cookie: string, body?: unknown) =>
  call(path, {
    method: "POST",
    cookie,
    headers: { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
const day = dailyDay();
const pickedDays = async (from: string) => {
  const { results } = await env.DB.prepare("SELECT item_ids FROM daily WHERE game = 'wildcard' AND day >= ? ORDER BY day")
    .bind(from)
    .all<{ item_ids: string }>();
  return results.map((r) => JSON.parse(r.item_ids) as string[]);
};

describe("the Daily hand", () => {
  it("picks one category per slot, in order, never two from a group", async () => {
    await ensureDays(env, WILDCARD_DAILY, "2027-01-01", 60);
    const days = await pickedDays("2027-01-01");
    expect(days).toHaveLength(60);
    for (const ids of days) {
      const picked = ids.map((id) => getCategory(id)!);
      expect(picked.every(Boolean)).toBe(true);
      expect(picked.map(slotOf)).toEqual([0, 1, 2, 3, 4]);
      const groups = picked.flatMap((c) => [c.group ?? []].flat());
      expect(new Set(groups).size).toBe(groups.length);
    }
  });

  it("repeats nothing within 21 days, with the letters as one item", async () => {
    await ensureDays(env, WILDCARD_DAILY, "2029-01-01", 120);
    const days = await pickedDays("2029-01-01");
    const last = new Map<string, number>();
    const closest = [Infinity, Infinity, Infinity, Infinity, Infinity];
    days.forEach((ids, d) =>
      ids.forEach((id, slot) => {
        const item = getCategory(id)!.kind === "letter" ? "letter" : id;
        if (last.has(item)) closest[slot] = Math.min(closest[slot], d - last.get(item)!);
        last.set(item, d);
      }),
    );
    expect(closest.every((d) => d > 21)).toBe(true);
    expect(days.flat()).not.toContain("letter");
  });

  it("starts, finishes once, and counts toward Top % and streaks", async () => {
    const [ann, bob] = [await newGuest(), await newGuest()];
    const start = await post(`/api/wildcard/daily/${day}/start`, ann.cookie);
    expect(start.status).toBe(200);
    const { categories } = (await start.json()) as { categories: string[] };
    expect(categories).toHaveLength(5);
    const hand = (first: number) => ({
      rounds: [
        { category: categories[0], animal: 4504, name: "Komodo dragon", points: first },
        { category: categories[1], animal: 1145, name: "Chestnut owlet", points: 100 },
      ],
    });

    const finish = await post(`/api/wildcard/daily/${day}/finish`, ann.cookie, hand(35));
    expect(finish.status).toBe(200);
    const { gameId, total } = (await finish.json()) as { gameId: string; total: number };
    expect(total).toBe(135);
    expect((await post(`/api/wildcard/daily/${day}/finish`, ann.cookie, hand(60))).status).toBe(409);
    expect((await post(`/api/wildcard/daily/${day}/start`, ann.cookie)).status).toBe(409);

    await post(`/api/wildcard/daily/${day}/finish`, bob.cookie, hand(10));
    const today = await getJson<DailyToday>("/api/wildcard/daily", ann.cookie);
    expect(today.play).toMatchObject({ finished: true, total: 135, top: 1 });
    expect(today.streak).toBe(1);
    expect(today.players).toBe(2);

    const results = await getJson<DailyResults & { items: { score: number }[] }>(`/api/wildcard/daily/${day}/results`, ann.cookie);
    expect(results.items.map((i) => i.score)).toEqual([35, 100, 0, 0, 0]);

    const game = await getJson<WildcardGameResult>(`/api/games/${gameId}`, ann.cookie);
    expect(game).toMatchObject({ gameType: "wildcard", total: 135, isYou: true });
    expect(game.rounds[0]).toMatchObject({ category: categories[0], title: getCategory(categories[0])!.title, name: "Komodo dragon" });
    expect(game.rounds[4]).toMatchObject({ animal: null, name: null, points: 0 });
  });
});

describe("saving rounds", () => {
  const day5 = ["a", "b", "c", "d", "e"];
  it("keeps the day's categories in order, filling in the rounds left out", () => {
    const parsed = parseRounds({ rounds: [{ category: "c", animal: 7, name: "Lion", points: 10 }] }, day5);
    expect(parsed?.map((r) => r.points)).toEqual([0, 0, 10, 0, 0]);
    expect(parsed?.[2]).toEqual({ category: "c", animal: 7, name: "Lion", points: 10 });
  });

  it("turns away what can't be a round", () => {
    const bad = [
      null,
      { rounds: "no" },
      { rounds: [{ category: "z", animal: 7, name: "Lion", points: 10 }] }, // not today's
      { rounds: [{ category: "a", animal: 7, name: "Lion", points: 15 }] }, // not a tier's points
      { rounds: [{ category: "a", animal: null, name: null, points: 10 }] }, // points for nothing
      { rounds: [{ category: "a", animal: 7, name: "", points: 10 }] }, // no name
      {
        rounds: [
          { category: "a", animal: 7, name: "Lion", points: 10 },
          { category: "a", animal: 8, name: "Tiger", points: 10 },
        ],
      }, // a category twice
    ];
    for (const body of bad) expect(parseRounds(body, day5), JSON.stringify(body)).toBeNull();
  });
});

describe("a room with friends", () => {
  type State = { type: "state"; room: RoomView; you: string };
  const state = (c: Client, ok: (r: RoomView) => boolean) => c.next<State>((m) => m.type === "state" && ok((m as State).room));

  it("plays a game: hidden answers, one each, the reveal and the saved results", async () => {
    const [ann, bo] = [await newGuest(), await newGuest()];
    const { code } = (await (await call("/api/wildcard/rooms", { method: "POST" })).json()) as { code: string };
    const a = await connect(`/api/wildcard/rooms/${code}/ws?name=Ann`, ann.cookie);
    const b = await connect(`/api/wildcard/rooms/${code}/ws?name=Bo`, bo.cookie);
    await state(a, (r) => r.players.length === 2);

    a.send({ type: "settings", settings: { rounds: 5, seconds: 30 } });
    a.send({ type: "start" });
    const first = (await state(b, (r) => r.phase === "round")).room;
    expect(first.count).toBe(5);
    expect(first.category).toBeTruthy();

    // Bad answers don't count; the first good one does, and can't be changed. Nobody sees it until the reveal.
    for (const bad of [
      { animal: 1.5, name: "X", points: 10 },
      { animal: 1, name: "X", points: 15 },
      { animal: 1, name: "", points: 10 },
    ])
      a.send({ type: "answer", ...bad });
    a.send({ type: "answer", animal: 7, name: "Okapi", points: 60, suit: "paw" });
    a.send({ type: "answer", animal: 8, name: "Lion", points: 10 });
    const waiting = (await state(b, (r) => r.players.some((p) => p.answered))).room;
    expect(waiting.answers).toEqual([]);
    expect(waiting.players.map((p) => p.answered)).toEqual([true, false]);

    // A suit that isn't one is dropped; the answer still counts.
    b.send({ type: "answer", animal: 7, name: "Okapi", points: 60, suit: "joker" as "paw" });
    const reveal = (await state(a, (r) => r.phase === "reveal")).room;
    expect(reveal.answers.map((x) => x.suit)).toEqual(["paw", undefined]);
    expect(reveal.answers.map((x) => [x.name, x.points])).toEqual([
      ["Okapi", 60],
      ["Okapi", 60],
    ]);
    expect(reveal.players.map((p) => p.score)).toEqual([60, 60]);

    // Only the host moves on.
    b.send({ type: "next" });
    for (let round = 1; round < 5; round++) {
      a.send({ type: "next" });
      await state(a, (r) => r.phase === "round" && r.index === round);
      a.send({ type: "answer", animal: 100 + round, name: `Animal ${round}`, points: 100 });
      b.send({ type: "answer", animal: 200 + round, name: `Other ${round}`, points: 10 });
      await state(a, (r) => r.phase === "reveal" && r.index === round);
    }
    a.send({ type: "next" });
    const over = (await state(a, (r) => r.phase === "over" && !!r.gameId)).room;
    expect(over.players.map((p) => p.score)).toEqual([460, 100]);
    expect(over.best.map((x) => [x.name, x.points])).toEqual([
      ["Animal 1", 100],
      ["Animal 2", 100],
      ["Animal 3", 100],
    ]);

    const saved = await getJson<WildcardFriendsResult>(`/api/games/${over.gameId}`, ann.cookie);
    expect(saved.mode).toBe("friends");
    expect(saved.players.map((p) => [p.name, p.score, p.place, p.isYou])).toEqual([
      ["Ann", 460, 1, true],
      ["Bo", 100, 2, false],
    ]);
    expect(saved.rounds).toHaveLength(5);
    expect(saved.rounds[0].title).toBe(getCategory(first.category!)!.title);
    expect(saved.rounds[1].answers.map((x) => [x.name, x.animalName, x.points])).toEqual([
      ["Ann", "Animal 1", 100],
      ["Bo", "Other 1", 10],
    ]);
  });
});
