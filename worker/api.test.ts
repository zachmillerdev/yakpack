// The Worker's smaller API routes (index.ts): votes, history lists, room creation and joining, grading, and errors.
import { createExecutionContext, createScheduledController, env, waitOnExecutionContext } from "cloudflare:test";
import { afterEach, describe, expect, it, vi } from "vitest";
import worker from "./index";
import { CATEGORIES } from "../src/games/slice/categories";
import { call, connect, getJson, newGuest } from "./test/helpers";
import { dailyDay } from "../src/lib/daily/daily";

describe("votes", () => {
  const categoryId = CATEGORIES[0].id;

  it("records a vote once, and keeps the first one", async () => {
    const guest = await newGuest();
    const vote = (v: string) =>
      call("/api/votes", { method: "POST", cookie: guest.cookie, body: JSON.stringify({ type: "slice", categoryId, vote: v }) });
    expect(await (await vote("like")).json()).toEqual({ vote: "like" });
    expect(await (await vote("dislike")).json()).toEqual({ vote: "like" });
    expect(await getJson("/api/me/votes?type=slice", guest.cookie)).toEqual({ [categoryId]: "like" });
  });

  it("keeps each guest's votes to themselves", async () => {
    const a = await newGuest();
    const b = await newGuest();
    await call("/api/votes", { method: "POST", cookie: a.cookie, body: JSON.stringify({ type: "slice", categoryId, vote: "dislike" }) });
    expect(await getJson("/api/me/votes?type=slice", a.cookie)).toEqual({ [categoryId]: "dislike" });
    expect(await getJson("/api/me/votes?type=slice", b.cookie)).toEqual({});
    expect(await getJson("/api/me/votes?type=slice")).toEqual({});
  });

  it("refuses bad votes", async () => {
    const guest = await newGuest();
    const post = (body: unknown) => call("/api/votes", { method: "POST", cookie: guest.cookie, body: JSON.stringify(body) });
    expect((await post({ type: "slice", categoryId: "made-up", vote: "like" })).status).toBe(400);
    expect((await post({ type: "ballpark", categoryId, vote: "like" })).status).toBe(400);
    expect((await post({ type: "slice", categoryId, vote: "love" })).status).toBe(400);
    expect((await post(null)).status).toBe(400);
    expect((await call("/api/votes", { method: "POST", cookie: guest.cookie, body: "not json" })).status).toBe(400);
  });

  it("needs a session, and a POST", async () => {
    const body = JSON.stringify({ type: "slice", categoryId, vote: "like" });
    expect((await call("/api/votes", { method: "POST", body })).status).toBe(401);
    expect((await call("/api/votes")).status).toBe(405);
  });
});

describe("history", () => {
  it("lists nothing for a visitor without a session", async () => {
    expect(await getJson("/api/me/games?type=ballpark")).toEqual([]);
    expect(await getJson("/api/me/games")).toEqual([]);
  });

  it("finds no game for an unknown id", async () => {
    const res = await call("/api/games/g_nothing");
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: "not_found" });
  });
});

describe("rooms", () => {
  it.each(["ballpark", "slice"])("creates a %s room with a fresh 4-letter code", async (game) => {
    const res = await call(`/api/${game}/rooms`, { method: "POST" });
    expect(res.status).toBe(200);
    const { code } = (await res.json()) as { code: string };
    expect(code).toMatch(/^[A-HJKMNP-Z]{4}$/);
  });

  it("only creates rooms with POST", async () => {
    expect((await call("/api/ballpark/rooms")).status).toBe(405);
  });

  it("limits how many rooms one address can create", async () => {
    const headers = { "cf-connecting-ip": "203.0.113.9" };
    const statuses: number[] = [];
    for (let i = 0; i < 6; i++) statuses.push((await call("/api/slice/rooms", { method: "POST", headers })).status);
    expect(statuses).toEqual([200, 200, 200, 200, 200, 429]);
  });

  it.each(["ballpark", "slice"])("tells a %s player when a room doesn't exist", async (game) => {
    const ws = await connect(`/api/${game}/rooms/ZZZZ/ws?name=Ann`);
    expect(await ws.next((m) => m.type === "error")).toEqual({ type: "error", error: "no_room" });
    expect((await ws.closed).code).toBe(4000);
  });

  it("refuses a code that can't be a room's", async () => {
    const res = await call("/api/ballpark/rooms/ILO1/ws?name=Ann", { headers: { Upgrade: "websocket" } });
    expect(res.status).toBe(404);
    const short = await call("/api/ballpark/rooms/ABC/ws?name=Ann", { headers: { Upgrade: "websocket" } });
    expect(short.status).toBe(404);
  });

  it("needs a WebSocket to join", async () => {
    const { code } = (await (await call("/api/ballpark/rooms", { method: "POST" })).json()) as { code: string };
    expect((await call(`/api/ballpark/rooms/${code}/ws?name=Ann`)).status).toBe(426);
  });
});

describe("grading (Think Twice)", () => {
  afterEach(() => vi.restoreAllMocks());

  const grade = (body: unknown, headers: Record<string, string> = {}) =>
    worker.fetch(
      new Request("https://yakpack.fun/api/grade", {
        method: "POST",
        headers: { "cf-connecting-ip": `10.9.${Math.floor(Math.random() * 256)}.1`, ...headers },
        body: typeof body === "string" ? body : JSON.stringify(body),
      }),
      env,
    );
  const claudeReplies = (text: string, status = 200) =>
    vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(
        async () =>
          new Response(status === 200 ? JSON.stringify({ content: [{ type: "text", text }], stop_reason: "end_turn" }) : text, { status }),
      );

  it("asks Claude to grade the answer, and passes back its verdict", async () => {
    const fetch = claudeReplies('Sure. {"verdict": "partial", "feedback": "Close."}');
    const res = await grade({ id: "bridge", answer: "17 minutes" });
    expect(await res.json()).toEqual({ verdict: "partial", feedback: "Close." });
    const [url, init] = fetch.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://api.anthropic.com/v1/messages");
    expect((init.headers as Record<string, string>)["x-api-key"]).toBe("test-key");
    const sent = JSON.parse(init.body as string) as { model: string; messages: { content: string }[] };
    expect(sent.model).toBe(env.MODEL);
    expect(sent.messages[0].content).toContain("17 minutes");
    expect(sent.messages[0].content).not.toMatch(/<[a-z]+>/);
  });

  it("reports a reply it can't read as an upstream error", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    claudeReplies("I think it's right.");
    const res = await grade({ id: "bridge", answer: "17" });
    expect(res.status).toBe(502);
    claudeReplies('{"verdict": "great"}');
    expect((await grade({ id: "bridge", answer: "17" })).status).toBe(502);
  });

  it("passes on Claude's error message", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    claudeReplies(JSON.stringify({ error: { type: "overloaded_error", message: "Overloaded" } }), 529);
    const res = await grade({ id: "bridge", answer: "17" });
    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({ error: "upstream_error", detail: "Anthropic API 529: overloaded_error: Overloaded" });
    claudeReplies("Bad gateway", 502);
    expect(await (await grade({ id: "bridge", answer: "17" })).json()).toEqual({
      error: "upstream_error",
      detail: "Anthropic API 502: Bad gateway",
    });
  });

  it("refuses bad requests without calling Claude", async () => {
    const fetch = claudeReplies("{}");
    expect((await grade({ id: "made-up", answer: "17" })).status).toBe(400);
    expect((await grade({ id: "bridge", answer: "   " })).status).toBe(400);
    expect((await grade("not json")).status).toBe(400);
    expect((await grade({ id: "bridge", answer: "17" }, { "content-length": "50000" })).status).toBe(413);
    expect(fetch).not.toHaveBeenCalled();
    const get = await worker.fetch(new Request("https://yakpack.fun/api/grade"), env);
    expect(get.status).toBe(405);
  });

  it("says when there's no API key", async () => {
    const res = await worker.fetch(new Request("https://yakpack.fun/api/grade", { method: "POST", body: "{}" }), {
      ...env,
      ANTHROPIC_API_KEY: undefined,
    });
    expect(res.status).toBe(503);
  });

  it("turns a failed call into an upstream error", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("network down"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect((await grade({ id: "bridge", answer: "17" })).status).toBe(502);
  });

  it("limits how often one address can ask", async () => {
    claudeReplies('{"verdict": "correct", "feedback": ""}');
    const headers = { "cf-connecting-ip": "203.0.113.11" };
    const statuses: number[] = [];
    for (let i = 0; i < 11; i++) statuses.push((await grade({ id: "bridge", answer: "17" }, headers)).status);
    expect(statuses.slice(0, 10).every((s) => s === 200)).toBe(true);
    expect(statuses[10]).toBe(429);
  });
});

describe("the nightly run", () => {
  afterEach(() => vi.restoreAllMocks());

  it("picks today and the next 7 days for each daily game", async () => {
    // Her name's Woman of the day would look women up on Wikipedia: no network here.
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("network down"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    const ctx = createExecutionContext();
    await worker.scheduled(createScheduledController({ cron: "0 2 * * *" }), env, ctx);
    await waitOnExecutionContext(ctx);
    const { results } = await env.DB.prepare("SELECT game, COUNT(*) AS n, MIN(day) AS first FROM daily GROUP BY game ORDER BY game").all();
    expect(results).toEqual([
      { game: "ballpark", n: 8, first: dailyDay() },
      { game: "dibs", n: 8, first: dailyDay() },
      { game: "her-name", n: 8, first: dailyDay() },
      { game: "offside", n: 8, first: dailyDay() },
      { game: "slice", n: 8, first: dailyDay() },
      { game: "wildcard", n: 8, first: dailyDay() },
    ]);
  });
});

it("answers unknown API addresses with 404", async () => {
  expect((await call("/api/nothing")).status).toBe(404);
  expect((await call("/api/slice/daily/not-a-day/results")).status).toBe(404);
});
