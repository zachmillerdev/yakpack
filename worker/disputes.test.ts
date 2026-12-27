// Guesses players say should have counted: what's kept, what's turned away, and how many people it takes to be seen.
import { env } from "cloudflare:test";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { CATEGORIES, getCategory } from "../src/games/slice/categories";
import { disputeId, type Dispute } from "../src/lib/disputes";
import { deleteOldDisputes, disputeRoutes, DISPUTES_NEEDED, MAX_A_DAY, MAX_RUNS_A_DAY } from "./disputes";
import type { Env } from "./env";
import { mergeStatements } from "./auth";
import { call, getJson, newGuest } from "./test/helpers";

const typed = CATEGORIES.find((c) => !c.list)!;
const picked = CATEGORIES.find((c) => c.list)!;

beforeEach(async () => {
  await env.DB.prepare("DELETE FROM disputes").run();
  await env.DB.prepare("DELETE FROM grade_counts").run();
});
afterEach(() => vi.unstubAllGlobals());

const send = async (cookie: string | undefined, body: unknown) =>
  (await call("/api/disputes", { method: "POST", cookie, body: JSON.stringify(body) })).status;
const count = async () => (await env.DB.prepare("SELECT COUNT(*) AS n FROM disputes").first<{ n: number }>())!.n;
const listed = () => getJson<Dispute[]>("/api/disputes");

it("shows a guess only once enough people have sent it, however they typed it", async () => {
  const ways = ["The Zorblax!", "zorblax", "  ZORBLAX "];
  for (let i = 0; i < DISPUTES_NEEDED; i++) {
    expect(await listed()).toEqual([]);
    const { cookie } = await newGuest();
    const body = { game: "slice", categoryId: typed.id, guess: ways[i % ways.length] };
    expect(await send(cookie, body)).toBe(200);
    expect(await send(cookie, body)).toBe(200); // Twice is still one person.
  }
  const id = await disputeId("slice", typed.id, "zorblax");
  expect(await listed()).toEqual([{ id, game: "slice", categoryId: typed.id, guess: "zorblax", players: DISPUTES_NEEDED }]);
});

it("takes a name a game doesn't know at all, in any category, but only where the list is the browser's", async () => {
  const { cookie } = await newGuest();
  expect(await send(cookie, { game: "wildcard", categoryId: null, guess: "Snorfle" })).toBe(200);
  expect(await send(cookie, { game: "her-name", categoryId: null, guess: "Ada Zorblax" })).toBe(200);
  expect(await send(cookie, { game: "slice", categoryId: null, guess: "Zorblax" })).toBe(400);
  expect(await send(cookie, { game: "betcha", categoryId: "countries-a", guess: "Atlantis" })).toBe(200);
  expect(await count()).toBe(3);
});

it("turns away what can't be a guess that should have counted", async () => {
  const { cookie } = await newGuest();
  const guess = "Zorblax";
  for (const body of [
    null,
    { game: "constructor", categoryId: typed.id, guess },
    { game: "slice", categoryId: "no-such-category", guess },
    { game: "slice", categoryId: picked.id, guess },
    { game: "slice", categoryId: typed.id, guess: getCategory(typed.id)!.answers[0].label }, // It counts already.
    { game: "slice", categoryId: typed.id, guess: "!!!" },
    { game: "slice", categoryId: typed.id, guess: "z".repeat(61) },
    { game: "slice", categoryId: typed.id, guess: 7 },
  ])
    expect(await send(cookie, body), JSON.stringify(body)).toBe(400);
  expect(await send(undefined, { game: "slice", categoryId: typed.id, guess })).toBe(401);
  expect(await count()).toBe(0);
});

it("keeps only so many a day from one person", async () => {
  const { cookie } = await newGuest();
  for (let i = 0; i < MAX_A_DAY + 3; i++) await send(cookie, { game: "wildcard", categoryId: null, guess: `Snorfle ${i}` });
  expect(await count()).toBe(MAX_A_DAY);
});

it("counts a guest who signs in once, and forgets old ones", async () => {
  const [guest, account] = [await newGuest(), await newGuest()];
  for (const { cookie } of [guest, account]) await send(cookie, { game: "wildcard", categoryId: null, guess: "Snorfle" });
  await env.DB.batch(mergeStatements(env, guest.id, account.id));
  expect(await count()).toBe(1);
  await env.DB.prepare("UPDATE disputes SET created_at = 0").run();
  await deleteOldDisputes(env);
  expect(await count()).toBe(0);
});

/** `people` different guests send the same guess to a site that can open issues. What comes after the response is done too. */
async function sendAs(people: number, guess: string, more: Partial<Env> = {}): Promise<void> {
  for (let i = 0; i < people; i++) {
    const { cookie } = await newGuest();
    const work: Promise<unknown>[] = [];
    const body = JSON.stringify({ game: "slice", categoryId: typed.id, guess });
    const request = new Request("https://yakpack.fun/api/disputes", { method: "POST", headers: { cookie }, body });
    const site = { ...env, VOTE_LIMITER: undefined, GITHUB_ISSUES_TOKEN: "test", later: (w: Promise<unknown>) => work.push(w), ...more };
    expect((await disputeRoutes(request, site as Env)).status).toBe(200);
    await Promise.all(work);
  }
}

it("starts Claude once enough people agree, once a guess and once a day, without repeating what they typed", async () => {
  const github = vi.fn<typeof fetch>(async () => new Response("{}", { status: 201 }));
  vi.stubGlobal("fetch", github);
  await sendAs(DISPUTES_NEEDED - 1, "Evil Zorblax");
  expect(github).not.toHaveBeenCalled();
  await sendAs(2, "Evil Zorblax");
  expect(github).toHaveBeenCalledOnce();
  const issue = JSON.parse(String(github.mock.calls[0][1]!.body));
  expect(issue).toMatchObject({
    title: `Disputed guess ${await disputeId("slice", typed.id, "evil zorblax")} in Slice`,
    labels: ["disputed-guess"],
  });
  expect(JSON.stringify(issue)).not.toMatch(/evil|zorblax/i);

  await sendAs(DISPUTES_NEEDED, "Snorfle");
  expect(github).toHaveBeenCalledTimes(MAX_RUNS_A_DAY);
});

it("only saves them without the GitHub token", async () => {
  const github = vi.fn<typeof fetch>();
  vi.stubGlobal("fetch", github);
  await sendAs(DISPUTES_NEEDED, "Zorblax", { GITHUB_ISSUES_TOKEN: undefined });
  expect(github).not.toHaveBeenCalled();
  expect(await listed()).toHaveLength(1);
});
