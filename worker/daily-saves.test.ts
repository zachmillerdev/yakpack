// Saving a Daily played in the browser (Dibs, Offside, Wildcard and Her name): the points the server works out itself,
// what it turns away, and that a day counts once.
import { env } from "cloudflare:test";
import { beforeEach, expect, it } from "vitest";
import { dailyDay } from "../src/lib/daily/daily";
import { getDailyQuestion, PLAYERS } from "../src/games/offside/data";
import { forgetMemos } from "./memo";
import { botLists } from "./bots";
import { call, newGuest } from "./test/helpers";

const day = dailyDay();

beforeEach(async () => {
  await env.DB.batch(["daily_counts", "daily_plays", "daily"].map((t) => env.DB.prepare(`DELETE FROM ${t}`)));
});

/** Makes `itemIds` the game's Daily for today, and gives back a new guest's way to save it. */
async function today(game: string, itemIds: string[]) {
  await env.DB.prepare("INSERT INTO daily (game, day, number, item_ids, created_at) VALUES (?, ?, 1, ?, 0)")
    .bind(game, day, JSON.stringify(itemIds))
    .run();
  return player(game);
}

/** A new guest's way to save the game's Daily. */
async function player(game: string) {
  const { cookie } = await newGuest();
  return async (body: unknown) => {
    const res = await call(`/api/${game}/daily/${day}/finish`, { method: "POST", cookie, body: JSON.stringify(body) });
    return { status: res.status, ...((await res.json()) as { total?: number; error?: string }) };
  };
}

/** Everyone's totals for the day: [score, players]. */
const totals = async (game: string) =>
  (
    await env.DB.prepare("SELECT score, n FROM daily_counts WHERE game = ? AND day = ? AND slot = -1").bind(game, day).all<{
      score: number;
      n: number;
    }>()
  ).results.map((r) => [r.score, r.n]);

it("Dibs: counts each word that's in the grid once, and a day once", async () => {
  const finish = await today("dibs", ["5-weather-82"]);
  // hail and wind are theme words (4 each), thrills isn't (5), and whirlwind is the best word (20).
  const words = ["hail", "HAIL", "wind", "thrills", "whirlwind", "sunshine"];
  expect(await finish({ words })).toMatchObject({ status: 200, total: 33 });
  expect(await finish({ words: ["hail"] })).toMatchObject({ status: 409, error: "finished" });
  expect(await totals("dibs")).toEqual([[33, 1]]);
});

it("Offside: scores the team itself, with nothing for a player who's offside", async () => {
  const finish = await today("offside", ["wins-only-defenders"]);
  const { best } = getDailyQuestion("wins-only-defenders")! as { best: string[] };
  expect((await finish({ picks: [...best.slice(0, 4), best[0]] })).status).toBe(400);
  expect((await finish({ picks: best.slice(0, 4) })).status).toBe(400);
  expect((await finish({ picks: [...best.slice(0, 4), "nobody"] })).status).toBe(400);

  const forward = PLAYERS.find((p) => p.name === "Robert Lewandowski")!.id;
  const { total } = await finish({ picks: [...best.slice(0, 4), forward] });
  const perfect = (await (await player("offside"))({ picks: best })).total!;
  expect(total).toBeGreaterThan(0);
  expect(total).toBeLessThan(perfect);
});

it("Wildcard: adds up the rounds, and turns away points no card is worth", async () => {
  const finish = await today("wildcard", ["starts-d", "grassland-bird"]);
  const dog = { category: "starts-d", animal: 144, name: "Dog", points: 10 };
  expect((await finish({ rounds: [{ ...dog, points: 99 }] })).status).toBe(400);
  expect((await finish({ rounds: [{ ...dog, category: "primates" }] })).status).toBe(400);
  // A round left out counts as no answer.
  expect(await finish({ rounds: [dog] })).toMatchObject({ status: 200, total: 10 });
  expect(await totals("wildcard")).toEqual([[10, 1]]);
});

it("Her name: adds up the rounds by category, whatever order they come in", async () => {
  const finish = await today("her-name", ["journalists", "singers"]);
  const singers = { category: "singers", points: 35, named: [1] };
  expect((await finish({ rounds: [singers, singers] })).status).toBe(400);
  // One woman a round, worth what a tier is; nobody is worth nothing.
  for (const wrong of [{ points: -1 }, { points: 36 }, { points: 0 }, { named: [1, 2] }, { named: [] }])
    expect((await finish({ rounds: [{ ...singers, ...wrong }] })).status, JSON.stringify(wrong)).toBe(400);
  expect(await finish({ rounds: [singers, { category: "journalists", points: 100, named: [3] }] })).toMatchObject({ total: 135 });
  const { scores } = (await env.DB.prepare("SELECT scores FROM daily_plays WHERE game = 'her-name'").first<{ scores: string }>())!;
  expect(JSON.parse(scores)).toEqual([100, 35]);
});

it("Name them all: sends how long the other players' lists are (and the bots'), without yours or whose they are", async () => {
  await env.DB.prepare("DELETE FROM her_name_named").run();
  forgetMemos();
  const [one, two] = [await newGuest(), await newGuest()];
  const add = (cookie: string, ids: number[]) => call("/api/her-name/list", { method: "POST", cookie, body: JSON.stringify({ ids }) });
  await add(one.cookie, [1, 2, 3]);
  await add(two.cookie, [4]);
  const list = async (cookie?: string) =>
    (await (await call("/api/her-name/list", { cookie })).json()) as { named: number[][]; others: number[][] };
  const mine = await list(one.cookie);
  expect(mine.named.map(([id]) => id)).toEqual([1, 2, 3]);
  // The real ones, on top of the bots'.
  const real = ({ others }: { others: number[][] }) => {
    const bots = new Map(botLists());
    return others.map(([names, n]) => [names, n - (bots.get(names) ?? 0)]).filter(([, n]) => n);
  };
  expect(real(mine)).toEqual([[1, 1]]);
  expect(real(await list(two.cookie))).toEqual([[3, 1]]);
  // Nobody yet: everyone's an other.
  expect(real(await list())).toHaveLength(2);
});
