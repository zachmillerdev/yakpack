// Her name (her-name.ts): the Daily roll call, saved by the browser, and the "Name them all" list.
import { env } from "cloudflare:test";
import { describe, expect, it } from "vitest";
import worker from "./index";
import { mergeStatements } from "./auth";
import { HER_NAME_DAILY } from "./her-name-daily";
import { ensureDays } from "./daily";
import { getCategory, levelOf } from "../src/games/her-name/categories";
import { dailyDay } from "../src/lib/daily/daily";
import type { DailyResults, DailyToday, HerNameGameResult } from "../src/lib/apiTypes";
import { call, getJson, newGuest } from "./test/helpers";

const post = (path: string, cookie: string, body?: unknown) =>
  call(path, {
    method: "POST",
    cookie,
    headers: { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
/** A day's three rounds: the first names a couple of women (one twice, which is saved once). */
const rounds = (a: number, b: number, c = 0) => ({
  rounds: [
    { points: a, named: [36153, 7186, 7186] },
    { points: b, named: [] },
    { points: c, named: [] },
  ],
});
const day = dailyDay();

describe("the Daily roll call", () => {
  it("picks an easy round, then a medium one, then a hard one, and none again within 21 days", async () => {
    await ensureDays(env, HER_NAME_DAILY, "2029-01-01", 120);
    const { results } = await env.DB.prepare(
      "SELECT item_ids FROM daily WHERE game = 'her-name' AND day >= '2029-01-01' ORDER BY day",
    ).all<{ item_ids: string }>();
    const days = results.map((r) => JSON.parse(r.item_ids) as string[]);
    expect(days.every((ids) => ids.map(levelOf).join() === "easy,medium,hard")).toBe(true);
    // Letters are one item, "letter", for repeats.
    const last = new Map<string, number>();
    let closest = Infinity;
    days.forEach((ids, d) =>
      ids.forEach((id) => {
        const item = id.startsWith("letter-") ? "letter" : id;
        if (last.has(item)) closest = Math.min(closest, d - last.get(item)!);
        last.set(item, d);
      }),
    );
    expect(closest).toBeGreaterThan(21);
  });

  it("picks three rounds a day, never two from the same group", async () => {
    await ensureDays(env, HER_NAME_DAILY, "2027-01-01", 30);
    const { results } = await env.DB.prepare(
      "SELECT item_ids FROM daily WHERE game = 'her-name' AND day BETWEEN '2027-01-01' AND '2027-01-30'",
    ).all<{
      item_ids: string;
    }>();
    expect(results).toHaveLength(30);
    for (const r of results) {
      const picked = (JSON.parse(r.item_ids) as string[]).map((id) => getCategory(id)!);
      expect(picked).toHaveLength(3);
      expect(picked.some((c) => !c || c.retired)).toBe(false);
      const groups = picked.flatMap((c) => [c.group ?? []].flat());
      expect(new Set(groups).size).toBe(groups.length);
    }
  });

  it("makes the first-name letters one item, a different letter each time", async () => {
    await ensureDays(env, HER_NAME_DAILY, "2028-01-01", 200);
    const { results } = await env.DB.prepare(
      "SELECT item_ids FROM daily WHERE game = 'her-name' AND day >= '2028-01-01' ORDER BY day",
    ).all<{
      item_ids: string;
    }>();
    const letters = results.flatMap((r) => (JSON.parse(r.item_ids) as string[]).filter((id) => id.startsWith("letter-")));
    expect(letters.length).toBeGreaterThan(3);
    expect(new Set(letters).size).toBe(letters.length);
    expect(results.every((r) => !(JSON.parse(r.item_ids) as string[]).includes("letter"))).toBe(true);
  });

  it("starts, finishes once, and counts toward Top % and streaks", async () => {
    const [ann, bob] = [await newGuest(), await newGuest()];
    const start = await post(`/api/her-name/daily/${day}/start`, ann.cookie);
    expect(start.status).toBe(200);
    const { categories } = (await start.json()) as { categories: string[] };
    expect(categories).toHaveLength(3);

    const finish = await post(`/api/her-name/daily/${day}/finish`, ann.cookie, rounds(41, 38));
    expect(finish.status).toBe(200);
    const { gameId, total } = (await finish.json()) as { gameId: string; total: number };
    expect(total).toBe(79);
    expect((await post(`/api/her-name/daily/${day}/finish`, ann.cookie, rounds(99, 99))).status).toBe(409);
    expect((await post(`/api/her-name/daily/${day}/start`, ann.cookie)).status).toBe(409);

    await post(`/api/her-name/daily/${day}/finish`, bob.cookie, rounds(10, 5));
    const today = await getJson<DailyToday>("/api/her-name/daily", ann.cookie);
    expect(today.play).toMatchObject({ finished: true, total: 79, top: 1 });
    expect(today.streak).toBe(1);
    expect(today.players).toBe(2);

    const results = await getJson<DailyResults & { items: { score: number }[] }>(`/api/her-name/daily/${day}/results`, ann.cookie);
    expect(results.items.map((i) => i.score)).toEqual([41, 38, 0]);

    const game = await getJson<HerNameGameResult>(`/api/games/${gameId}`, ann.cookie);
    expect(game).toMatchObject({ gameType: "her-name", total: 79, isYou: true });
    expect(game.rounds[0]).toMatchObject({ category: categories[0], title: getCategory(categories[0])!.title, named: [36153, 7186] });
    expect((await getJson<HerNameGameResult>(`/api/games/${gameId}`)).isYou).toBe(false);
  });

  it("saves a day picked when there were fewer rounds with that many", async () => {
    await env.DB.prepare("INSERT INTO daily (game, day, number, item_ids, created_at) VALUES ('her-name', '2020-01-01', -1, ?, 0)")
      .bind(JSON.stringify(["scientists", "tennis"]))
      .run();
    const guest = await newGuest();
    const two = {
      rounds: [
        { points: 3, named: [7186] },
        { points: 0, named: [] },
      ],
    };
    expect((await post("/api/her-name/daily/2020-01-01/finish", guest.cookie, rounds(1, 1))).status).toBe(400);
    expect((await post("/api/her-name/daily/2020-01-01/finish", guest.cookie, two)).status).toBe(200);
  });

  it("saves rounds by category, counting a category the page left out as 0", async () => {
    // A page older than one of the day's categories (left in a tab across a deploy) plays the other two.
    await env.DB.prepare("INSERT INTO daily (game, day, number, item_ids, created_at) VALUES ('her-name', '2020-02-01', -2, ?, 0)")
      .bind(JSON.stringify(["singers", "scientists", "tennis"]))
      .run();
    const guest = await newGuest();
    const twice = { category: "tennis", points: 1, named: [] };
    expect((await post("/api/her-name/daily/2020-02-01/finish", guest.cookie, { rounds: [twice, twice] })).status).toBe(400);
    // Some rounds with their category and some without: no way to line them up.
    const mixed = { rounds: [twice, { points: 1, named: [] }, { points: 1, named: [] }] };
    expect((await post("/api/her-name/daily/2020-02-01/finish", guest.cookie, mixed)).status).toBe(400);
    const res = await post("/api/her-name/daily/2020-02-01/finish", guest.cookie, {
      rounds: [
        { category: "tennis", points: 2, named: [7186] },
        { category: "singers", points: 3, named: [36153] },
      ],
    });
    expect(res.status).toBe(200);
    const { gameId, total } = (await res.json()) as { gameId: string; total: number };
    expect(total).toBe(5);
    const game = await getJson<HerNameGameResult>(`/api/games/${gameId}`, guest.cookie);
    expect(game.rounds.map((r) => [r.category, r.points, r.named])).toEqual([
      ["singers", 3, [36153]],
      ["scientists", 0, []],
      ["tennis", 2, [7186]],
    ]);
  });

  it.each([
    ["no rounds", {}],
    ["no rounds at all", { rounds: [] }],
    ["a category not in the day", { rounds: [{ category: "not-a-category", points: 1, named: [] }] }],

    ["one round", { rounds: [{ points: 1, named: [] }] }],
    [
      "two rounds",
      {
        rounds: [
          { points: 1, named: [] },
          { points: 1, named: [] },
        ],
      },
    ],
    ["negative points", rounds(-1, 0)],
    ["impossible points", rounds(99_999, 0)],
    [
      "a made-up id",
      {
        rounds: [
          { points: 1, named: ["Q36153"] },
          { points: 0, named: [] },
          { points: 0, named: [] },
        ],
      },
    ],
  ])("refuses a finish with %s", async (_, body) => {
    const guest = await newGuest();
    expect((await post(`/api/her-name/daily/${day}/finish`, guest.cookie, body)).status).toBe(400);
  });

  it("needs a session, a day that's out, and POST", async () => {
    expect((await call(`/api/her-name/daily/${day}/start`, { method: "POST" })).status).toBe(401);
    const guest = await newGuest();
    expect((await post("/api/her-name/daily/2999-01-01/start", guest.cookie)).status).toBe(404);
    expect((await call(`/api/her-name/daily/${day}/start`, { cookie: guest.cookie })).status).toBe(405);
    // There's no room to play it in.
    expect((await call(`/api/her-name/daily/${day}/ws`, { cookie: guest.cookie, headers: { Upgrade: "websocket" } })).status).toBe(404);
  });
});

describe("Name them all", () => {
  it("adds women once each, in the order first named", async () => {
    const guest = await newGuest();
    expect(await getJson("/api/her-name/list", guest.cookie)).toEqual({ named: [] });
    expect((await post("/api/her-name/list", guest.cookie, { ids: [36153, 7186] })).status).toBe(200);
    await post("/api/her-name/list", guest.cookie, { ids: [7186, 1] });
    const { named } = await getJson<{ named: [number, number][] }>("/api/her-name/list", guest.cookie);
    expect(named.map(([id]) => id).sort((a, b) => a - b)).toEqual([1, 7186, 36153]);
    expect(named.find(([id]) => id === 7186)![1]).toBe(named.find(([id]) => id === 36153)![1]);
  });

  it.each([[{}], [{ ids: [] }], [{ ids: ["Q1"] }], [{ ids: [0] }], [{ ids: Array.from({ length: 201 }, (_, i) => i + 1) }]])(
    "refuses %j",
    async (body) => {
      const guest = await newGuest();
      expect((await post("/api/her-name/list", guest.cookie, body)).status).toBe(400);
    },
  );

  it("needs a session to add, and has nothing for a stranger", async () => {
    expect((await call("/api/her-name/list", { method: "POST", body: JSON.stringify({ ids: [1] }) })).status).toBe(401);
    expect(await (await worker.fetch(new Request("https://yakpack.fun/api/her-name/list"), env)).json()).toEqual({ named: [] });
  });

  it("moves a guest's list to their account when they sign in elsewhere", async () => {
    const [account, phone] = [await newGuest(), await newGuest()];
    await post("/api/her-name/list", account.cookie, { ids: [1, 2] });
    await post("/api/her-name/list", phone.cookie, { ids: [2, 3] });
    await env.DB.batch(mergeStatements(env, phone.id, account.id));
    const { named } = await getJson<{ named: [number, number][] }>("/api/her-name/list", account.cookie);
    expect(named.map(([id]) => id).sort()).toEqual([1, 2, 3]);
  });
});
