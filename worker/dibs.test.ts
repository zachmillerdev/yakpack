// Dibs: the Daily (dibs.ts, played in the browser and checked here) and rooms with friends (dibs-room.ts).
import { env, runDurableObjectAlarm } from "cloudflare:test";
import { DEFAULT_NAMES } from "../src/lib/rooms/names";
import { describe, expect, it } from "vitest";
import { DIBS_DAILY } from "./dibs-daily";
import { THEMES } from "../src/games/dibs/themes";
import { ensureDays } from "./daily";
import { bestMissed, gridById, gridIds, publicGrid, randomGrid, scoringGrid, wordPoints } from "./dibs-data";
import { dailyDay } from "../src/lib/daily/daily";
import { pointsFor } from "../src/games/dibs/settings";
import type { DailyToday, DibsGameResult } from "../src/lib/apiTypes";
import type { PublicGrid, RoomView, ServerMessage } from "../src/games/dibs/protocol";
import { call, connect, getJson, newGuest } from "./test/helpers";
import { createRoom, drop, editRoom, eventually, join as joinRoom, type Player, readRoom, refused, roomStub } from "./test/rooms";

type P = Player<RoomView>;
const join = (code: string, name: string, opts?: { cookie?: string; token?: string }) => joinRoom<RoomView>("dibs", code, name, opts);
const post = (path: string, cookie: string, body?: unknown) =>
  call(path, {
    method: "POST",
    cookie,
    headers: { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
const day = dailyDay();

describe("grids", () => {
  it("has 200 grids per theme in each size", () => {
    expect(gridIds(5)).toHaveLength(THEMES.length * 200);
    expect(gridIds(6)).toHaveLength(THEMES.length * 200);
    expect(THEMES).toHaveLength(26);
    expect(gridById("5-fantasy-199")).toMatchObject({ size: 5, theme: "fantasy" });
    expect(gridById("5-food-0")).toMatchObject({ size: 5, theme: "food" });
    expect(gridById("5-nope-0")).toBeNull();
  });

  it("works out a grid's words, theme words and points", () => {
    const grid = publicGrid(randomGrid(6));
    expect(grid.letters).toHaveLength(36);
    expect(grid.words).toContain(grid.hidden);
    expect(grid.themeWords.length).toBeGreaterThanOrEqual(8);
    expect(wordPoints(grid, grid.hidden)).toBe(pointsFor(grid.hidden, { theme: grid.themeWords.includes(grid.hidden), hidden: true }));
    const missed = bestMissed(grid, new Set());
    expect(missed).toHaveLength(5);
    expect(missed.every((m) => grid.themeWords.includes(m.word) && m.word !== grid.hidden)).toBe(true);
    expect(missed[0].points).toBeGreaterThanOrEqual(missed[2].points);
  });
});

describe("scoring a finished game", () => {
  // Searching the whole word list is slow (much slower under coverage, as CI runs it), so a few grids of each size,
  // from different themes, and more time than the usual 5 seconds.
  it("finds the same theme words from the theme list alone as from the whole word list", { timeout: 30_000 }, () => {
    for (const id of [...gridIds(5).filter((_, i) => i % 800 === 7), ...gridIds(6).filter((_, i) => i % 800 === 13)]) {
      const record = gridById(id)!;
      expect(scoringGrid(record).themeWords.sort(), id).toEqual([...publicGrid(record).themeWords].sort());
    }
  });
});

describe("the Daily", () => {
  it("picks a 5×5 grid a day, never repeating a theme within 10 days", async () => {
    await ensureDays(env, DIBS_DAILY, "2027-01-01", 40);
    const { results } = await env.DB.prepare("SELECT item_ids FROM daily WHERE game = 'dibs' AND day >= '2027-01-01' ORDER BY day").all<{
      item_ids: string;
    }>();
    expect(results).toHaveLength(40);
    const grids = results.map((r) => gridById((JSON.parse(r.item_ids) as string[])[0])!);
    expect(grids.every((g) => g?.size === 5)).toBe(true);
    for (let i = 0; i < grids.length; i++)
      for (let j = i + 1; j <= i + 10 && j < grids.length; j++) expect(grids[j].theme).not.toBe(grids[i].theme);
  });

  it("starts, checks the words found, saves once, and counts toward streaks", async () => {
    const [ann, bob] = [await newGuest(), await newGuest()];
    const start = await post(`/api/dibs/daily/${day}/start`, ann.cookie);
    expect(start.status).toBe(200);
    const { grid } = (await start.json()) as { grid: PublicGrid; number: number };
    expect(grid.size).toBe(5);

    // Real words count once each, in any case; made-up words and words not in this grid don't. (Not the best word: it's
    // sent on its own below, and on some grids it sorts into the first few words.)
    const real = grid.words.filter((w) => w !== grid.hidden).slice(0, 3);
    const finish = await post(`/api/dibs/daily/${day}/finish`, ann.cookie, {
      words: [...real, real[0].toUpperCase(), "qqqq", grid.words.includes("zyzzyva") ? "" : "zyzzyva", grid.hidden],
    });
    expect(finish.status).toBe(200);
    const { gameId, total } = (await finish.json()) as { gameId: string; total: number };
    const expected = [...real, grid.hidden].reduce((s, w) => s + wordPoints(grid, w), 0);
    expect(total).toBe(expected);
    expect((await post(`/api/dibs/daily/${day}/finish`, ann.cookie, { words: real })).status).toBe(409);
    expect((await post(`/api/dibs/daily/${day}/start`, ann.cookie)).status).toBe(409);
    expect((await post(`/api/dibs/daily/${day}/finish`, bob.cookie, { words: "pear" })).status).toBe(400);
    await post(`/api/dibs/daily/${day}/finish`, bob.cookie, { words: [] });

    const today = await getJson<DailyToday>("/api/dibs/daily", ann.cookie);
    // With the saved game, so the home card can show its grid straight away.
    expect(today.play).toMatchObject({ finished: true, total: expected, top: 1, gameId });
    expect(today.streak).toBe(1);

    const game = await getJson<DibsGameResult>(`/api/games/${gameId}`, ann.cookie);
    expect(game).toMatchObject({ gameType: "dibs", mode: "daily", size: 5, letters: grid.letters, hidden: grid.hidden });
    expect(game.words.map((w) => w.word)).toEqual([...real, grid.hidden]);
    expect(game.hiddenBy).toBe(game.players[0].name);
    expect(game.players[0]).toMatchObject({ score: expected, isYou: true });
    expect((await getJson<DibsGameResult>(`/api/games/${gameId}`)).players[0].isYou).toBe(false);
  });

  it("needs a session and a real day", async () => {
    expect((await call(`/api/dibs/daily/${day}/start`, { method: "POST" })).status).toBe(401);
    const guest = await newGuest();
    expect((await post("/api/dibs/daily/1999-01-01/start", guest.cookie)).status).toBe(404);
  });
});

async function lobby(...names: string[]): Promise<{ code: string; players: P[]; cookies: string[] }> {
  const code = await createRoom("dibs");
  const players: P[] = [];
  const cookies: string[] = [];
  for (const name of names) {
    const guest = await newGuest();
    cookies.push(guest.cookie);
    players.push(await join(code, name, { cookie: guest.cookie }));
  }
  return { code, players, cookies };
}

/** A saved game with friends, straight from the database: its settings, and its players by name. */
async function savedFriendsGame(id: string): Promise<{ settings: unknown; players: { name: string; place: number }[] }> {
  const game = await env.DB.prepare("SELECT settings FROM games WHERE id = ?").bind(id).first<{ settings: string }>();
  const { results } = await env.DB.prepare("SELECT display_name AS name, place FROM game_players WHERE game_id = ? ORDER BY display_name")
    .bind(id)
    .all<{ name: string; place: number }>();
  return { settings: JSON.parse(game!.settings), players: results };
}

/** End the 3-2-1 countdown now, so the round's words can be claimed. */
const skipCountdown = (code: string) => editRoom<{ startedAt: number }>("dibs", code, (r) => (r.startedAt = Date.now() - 1));

/** The next reply to a claim. */
const claimed = async (p: P) => (await p.next<Extract<ServerMessage, { type: "claimed" }>>((m) => m.type === "claimed")).claim;

describe("a TV showing a room", () => {
  /** Connect a TV to the room, and wait for its first look at the room (or its error). */
  async function tv(code: string): Promise<{ client: Awaited<ReturnType<typeof connect>>; first: Record<string, unknown> }> {
    const client = await connect(`/api/dibs/rooms/${code}/ws?screen=1`);
    return { client, first: await client.next((m) => m.type === "state" || m.type === "error") };
  }

  it("gets every update without being a player, and phones hear it's there", async () => {
    const { code, players } = await lobby("Ann", "Bob");
    const screen = await tv(code);
    expect(screen.first).toMatchObject({ type: "state", you: "", room: { screens: 1 } });
    expect((screen.first.room as RoomView).players.map((p) => p.name)).toEqual(["Ann", "Bob"]);
    await players[1].state((r) => r.screens === 1);
    // It sees the round start and the words called, and sending anything does nothing.
    screen.client.send({ type: "start" });
    players[0].send({ type: "start" });
    const view = await players[0].state((r) => r.phase === "playing");
    await skipCountdown(code);
    screen.client.send({ type: "claim", word: view.grid!.hidden });
    players[1].send({ type: "claim", word: view.grid!.words[0] });
    const seen = await screen.client.next((m) => m.type === "state" && (m.room as RoomView).claims.length === 1);
    expect((seen.room as RoomView).claims[0].by).toBe(players[1].id);
  });

  it("isn't counted once it's gone", async () => {
    const { code, players } = await lobby("Ann");
    const screen = await tv(code);
    await players[0].state((r) => r.screens === 1);
    screen.client.ws.close(1000);
    expect((await players[0].state((r) => r.screens === 0)).players).toHaveLength(1);
  });

  it("can be disconnected by the host, and only the host", async () => {
    const { code, players } = await lobby("Ann", "Bob");
    const screen = await tv(code);
    await players[0].state((r) => r.screens === 1);
    players[1].send({ type: "dropScreens" });
    players[0].send({ type: "dropScreens" });
    expect(await screen.client.next((m) => m.type === "error")).toMatchObject({ error: "kicked" });
    await players[1].state((r) => r.screens === 0);
  });

  it("keeps a room nobody's joined while it shows it (a room made on the TV), then lets it go", async () => {
    const code = await createRoom("dibs");
    const screen = await tv(code);
    const longAgo = (r: { emptySince: number | null } | null) => {
      if (r) r.emptySince = Date.now() - 60 * 60 * 1000;
    };
    await editRoom("dibs", code, longAgo);
    await runDurableObjectAlarm(roomStub("dibs", code));
    expect(await readRoom("dibs", code)).not.toBeNull();
    // The first to join is the host.
    const ann = await join(code, "Ann");
    expect((await ann.state((r) => r.players.length === 1)).players[0].isHost).toBe(true);
    ann.send({ type: "leave" });
    // The TV's gone: the room goes too.
    screen.client.ws.close(1000);
    await eventually(async () => {
      await editRoom("dibs", code, longAgo);
      await runDurableObjectAlarm(roomStub("dibs", code));
      return (await readRoom("dibs", code)) === null;
    });
  });

  it("can't show a room that doesn't exist", async () => {
    expect((await tv("ZZZZ")).first).toMatchObject({ type: "error", error: "no_room" });
  });
});

describe("with friends", () => {
  it("gives each player a colour, and refuses a ninth player", async () => {
    const { code, players } = await lobby("Ann", "Bob", "Cat", "Dee", "Eve", "Fay", "Gus", "Hal");
    const view = await players[0].state((r) => r.players.length === 8);
    expect(view.players.map((p) => p.color)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    expect(view.players[0].isHost).toBe(true);
    expect(view.settings).toEqual({ mode: "dibs", size: 5, seconds: 120 });
    expect(view.grid).toBeNull();
    expect(await refused("dibs", code, "Ivy")).toBe("room_full");
  });

  it("gives a default name to anyone who joins without one, or under a name in use, which they can change in the lobby", async () => {
    const { code, players } = await lobby("Ann");
    const yak = await join(code, "");
    const given = (await yak.state((r) => r.players.length === 2)).players.find((p) => p.id === yak.id)!.name;
    expect(DEFAULT_NAMES).toContain(given);
    // Someone else joining under a name that's taken (on another device): a default one too.
    const second = await join(code, "ann");
    const secondName = (await second.state((r) => r.players.length === 3)).players.find((p) => p.id === second.id)!.name;
    expect(DEFAULT_NAMES).toContain(secondName);
    expect(secondName).not.toBe(given);
    // Someone else's name is refused (the lobby says so before sending); a new one is cleaned up and shown to everyone.
    yak.send({ type: "rename", name: "ann" });
    yak.send({ type: "rename", name: "  Zed  " });
    const view = await players[0].state((r) => r.players.some((p) => p.name === "Zed"));
    expect(view.players.map((p) => p.name)).toEqual(["Ann", "Zed", secondName]);
  });

  it("lets only the host change settings, to allowed modes, sizes and times", async () => {
    const { players } = await lobby("Ann", "Bob");
    players[1].send({ type: "settings", settings: { mode: "share", size: 6, seconds: 60 } });
    players[0].send({ type: "settings", settings: { mode: "dibs", size: 7, seconds: 60 } });
    players[0].send({ type: "settings", settings: { mode: "share", size: 6, seconds: 180 } });
    let view = await players[0].state((r) => r.settings.size === 6);
    expect(view.settings).toEqual({ mode: "share", size: 6, seconds: 180 });
    // An unknown mode keeps the one there is.
    players[0].send({ type: "settings", settings: { mode: "teams" as never, size: 5, seconds: 180 } });
    view = await players[0].state((r) => r.settings.size === 5);
    expect(view.settings.mode).toBe("share");
  });

  it("keeps both of two quick setting changes: each sends only what changed", async () => {
    const { players } = await lobby("Ann", "Bob");
    players[0].send({ type: "settings", settings: { size: 6 } });
    players[0].send({ type: "settings", settings: { seconds: 60 } });
    const view = await players[0].state((r) => r.settings.seconds === 60);
    expect(view.settings).toEqual({ mode: "dibs", size: 6, seconds: 60 });
  });

  it("in Share, gives a word to everyone who finds it, and doubles a word only one player found", async () => {
    const { code, players } = await lobby("Ann", "Bob");
    players[0].send({ type: "settings", settings: { mode: "share", size: 5, seconds: 120 } });
    players[0].send({ type: "start" });
    let view = await players[0].state((r) => r.phase === "playing");
    const grid = view.grid!;
    const [both, annOnly] = grid.words.filter((w) => w !== grid.hidden);
    await skipCountdown(code);

    players[0].send({ type: "claim", word: both });
    expect(await claimed(players[0])).toEqual({ word: both, result: "yours" });
    // Bob finds it too: it's his as well (not "taken"), and sending it again changes nothing.
    players[1].send({ type: "claim", word: both });
    expect(await claimed(players[1])).toEqual({ word: both, result: "yours" });
    players[1].send({ type: "claim", word: both });
    expect(await claimed(players[1])).toEqual({ word: both, result: "yours" });
    players[0].send({ type: "claim", word: annOnly });
    expect((await claimed(players[0])).result).toBe("yours");
    // The hidden word, found by Bob alone: not doubled (it's worth plenty already).
    players[1].send({ type: "claim", word: grid.hidden });
    expect((await claimed(players[1])).result).toBe("yours");

    view = await players[0].state((r) => r.claims.length === 3);
    expect(view.claims.map((c) => [c.word, c.by, c.also])).toEqual([
      [grid.hidden, players[1].id, undefined],
      [annOnly, players[0].id, undefined],
      [both, players[0].id, [players[1].id]],
    ]);

    await editRoom<{ deadline: number }>("dibs", code, (r) => (r.deadline = Date.now() - 1));
    await runDurableObjectAlarm(roomStub("dibs", code));
    view = await players[0].state((r) => r.phase === "over");
    expect(view.claims.map((c) => [c.word, c.points, !!c.rare])).toEqual([
      [grid.hidden, wordPoints(grid, grid.hidden), false],
      [annOnly, wordPoints(grid, annOnly) * 2, true],
      [both, wordPoints(grid, both), false],
    ]);
    expect(view.players.map((p) => p.score)).toEqual([
      wordPoints(grid, both) + wordPoints(grid, annOnly) * 2,
      wordPoints(grid, both) + wordPoints(grid, grid.hidden),
    ]);
    expect((await savedFriendsGame(view.gameId!)).settings).toEqual({ mode: "friends", size: 5, seconds: 120, share: true });
  });

  it("gives a word to whoever calls dibs first, and nobody else", async () => {
    const { code, players, cookies } = await lobby("Ann", "Bob");
    players[0].send({ type: "start" });
    let view = await players[0].state((r) => r.phase === "playing");
    const grid = view.grid!;
    expect(grid.size).toBe(5);
    // A 3-2-1 countdown first: the clock starts after it, and claims before it are ignored.
    expect(view.startsAt).toBeGreaterThan(Date.now() + 2000);
    expect(view.deadline).toBe(view.startsAt! + 120_000);
    const [first, second] = grid.words.filter((w) => w !== grid.hidden);
    players[0].send({ type: "claim", word: "qqqq" });
    await skipCountdown(code);

    players[0].send({ type: "claim", word: first });
    expect(await claimed(players[0])).toEqual({ word: first, result: "yours" });
    players[1].send({ type: "claim", word: first.toUpperCase() });
    expect(await claimed(players[1])).toEqual({ word: first, result: "taken", by: players[0].id });
    players[1].send({ type: "claim", word: "qqqq" });
    expect((await claimed(players[1])).result).toBe("not_in_grid");
    players[1].send({ type: "claim", word: second });
    expect((await claimed(players[1])).result).toBe("yours");
    players[1].send({ type: "claim", word: grid.hidden });
    expect((await claimed(players[1])).result).toBe("yours");

    view = await players[0].state((r) => r.claims.length === 3);
    expect(view.claims.map((c) => [c.word, c.by])).toEqual([
      [grid.hidden, players[1].id],
      [second, players[1].id],
      [first, players[0].id],
    ]);
    expect(view.players.map((p) => p.score)).toEqual([wordPoints(grid, first), wordPoints(grid, second) + wordPoints(grid, grid.hidden)]);
    expect(view.missed).toEqual([]);

    // Time's up: the round ends, and the game is saved.
    await editRoom<{ deadline: number }>("dibs", code, (r) => (r.deadline = Date.now() - 1));
    await runDurableObjectAlarm(roomStub("dibs", code));
    view = await players[0].state((r) => r.phase === "over");
    expect(view.hiddenBy).toBe(players[1].id);
    expect(view.missed).toHaveLength(5);
    expect(view.gameId).toMatch(/^g_/);
    players[0].send({ type: "claim", word: grid.words.at(-1)! });

    // Only what the stats need is saved: no words, grid or colours (those stay in the room for its "All words").
    expect(await savedFriendsGame(view.gameId!)).toEqual({
      settings: { mode: "friends", size: 5, seconds: 120 },
      players: [
        { name: "Ann", place: 2 },
        { name: "Bob", place: 1 },
      ],
    });
    expect((await call(`/api/games/${view.gameId}`, { cookie: cookies[1] })).status).toBe(404);

    // Play again: a new grid with a new theme, scores back to 0.
    players[0].send({ type: "playAgain" });
    view = await players[0].state((r) => r.phase === "playing");
    expect(view.grid!.theme).not.toBe(grid.theme);
    expect(view.claims).toEqual([]);
    expect(view.players.map((p) => p.score)).toEqual([0, 0]);
  });

  it("goes back to the lobby when the host wants to change settings", async () => {
    const { code, players } = await lobby("Ann", "Bob");
    players[0].send({ type: "start" });
    await players[0].state((r) => r.phase === "playing");
    players[0].send({ type: "lobby" });
    await editRoom<{ deadline: number }>("dibs", code, (r) => (r.deadline = Date.now() - 1));
    await runDurableObjectAlarm(roomStub("dibs", code));
    await players[0].state((r) => r.phase === "over");
    players[1].send({ type: "lobby" });
    players[0].send({ type: "lobby" });
    const view = await players[1].state((r) => r.phase === "lobby");
    expect(view.grid).toBeNull();
  });

  it("lets only the host skip the reveal, for everyone, until the next round", async () => {
    const { code, players } = await lobby("Ann", "Bob");
    players[0].send({ type: "start" });
    await players[0].state((r) => r.phase === "playing");
    players[0].send({ type: "skipReveal" }); // not while playing
    await editRoom<{ deadline: number }>("dibs", code, (r) => (r.deadline = Date.now() - 1));
    await runDurableObjectAlarm(roomStub("dibs", code));
    expect((await players[1].state((r) => r.phase === "over")).revealSkipped).toBe(false);
    players[1].send({ type: "skipReveal" }); // not the host
    // (Messages are handled in order: once the host's settings change is back, Bob's message has been turned down.)
    players[0].send({ type: "settings", settings: { size: 6, seconds: 120 } });
    expect((await players[1].state((r) => r.settings.size === 6)).revealSkipped).toBe(false);
    players[0].send({ type: "skipReveal" });
    expect((await players[1].state((r) => r.revealSkipped)).revealSkipped).toBe(true);
    players[0].send({ type: "playAgain" });
    expect((await players[1].state((r) => r.phase === "playing")).revealSkipped).toBe(false);
  });

  it("tells everyone when a TV has finished the reveal, once per round, and only from a TV", async () => {
    const { code, players } = await lobby("Ann", "Bob");
    const tv = await connect(`/api/dibs/rooms/${code}/ws?screen=1`);
    players[0].send({ type: "start" });
    await players[0].state((r) => r.phase === "playing");
    // Not before the round's over.
    tv.send({ type: "revealDone" });
    await editRoom<{ deadline: number }>("dibs", code, (r) => (r.deadline = Date.now() - 1));
    await runDurableObjectAlarm(roomStub("dibs", code));
    let view = await players[0].state((r) => r.phase === "over");
    expect(view.revealDone).toBe(false);
    // A player can't say it for the TV.
    players[1].send({ type: "revealDone" });
    tv.send({ type: "revealDone" });
    view = await players[1].state((r) => r.revealDone);
    expect(view.revealDone).toBe(true);
    // A new round starts without it.
    players[0].send({ type: "playAgain" });
    view = await players[0].state((r) => r.phase === "playing");
    expect(view.revealDone).toBe(false);
  });

  it("lets only the host set the reveal speed, for everyone, and keeps it for later rounds", async () => {
    const { code, players } = await lobby("Ann", "Bob");
    const fast = async (check: (r: RoomView) => boolean) => (await players[1].state(check)).revealFast;
    expect(await fast(() => true)).toBe(false);
    players[1].send({ type: "revealSpeed", fast: true }); // not the host
    players[0].send({ type: "revealSpeed", fast: "yes" as unknown as boolean }); // not a speed
    // (Messages are handled in order: once the host's settings change is back, the others have been turned down.)
    players[0].send({ type: "settings", settings: { size: 6, seconds: 120 } });
    expect(await fast((r) => r.settings.size === 6)).toBe(false);
    players[0].send({ type: "revealSpeed", fast: true });
    expect(await fast((r) => r.revealFast)).toBe(true);
    // Still fast after a round, and the next.
    for (let round = 0; round < 2; round++) {
      players[0].send({ type: round ? "playAgain" : "start" });
      expect(await fast((r) => r.phase === "playing")).toBe(true);
      await editRoom<{ deadline: number }>("dibs", code, (r) => (r.deadline = Date.now() - 1));
      await runDurableObjectAlarm(roomStub("dibs", code));
      expect(await fast((r) => r.phase === "over")).toBe(true);
    }
    players[0].send({ type: "revealSpeed", fast: false });
    expect(await fast((r) => !r.revealFast)).toBe(false);
  });

  it("doesn't keep a game played alone", async () => {
    const { code, players } = await lobby("Ann");
    players[0].send({ type: "start" });
    await players[0].state((r) => r.phase === "playing");
    await editRoom<{ deadline: number }>("dibs", code, (r) => (r.deadline = Date.now() - 1));
    await runDurableObjectAlarm(roomStub("dibs", code));
    const view = await players[0].state((r) => r.phase === "over");
    expect(view.gameId).toBeNull();
  });

  it("saves two players from one browser once", async () => {
    const code = await createRoom("dibs");
    const guest = await newGuest();
    const ann = await join(code, "Ann", { cookie: guest.cookie });
    await join(code, "Bob", { cookie: guest.cookie });
    await join(code, "Cat", { cookie: (await newGuest()).cookie });
    ann.send({ type: "start" });
    await ann.state((r) => r.phase === "playing");
    await editRoom<{ deadline: number }>("dibs", code, (r) => (r.deadline = Date.now() - 1));
    await runDurableObjectAlarm(roomStub("dibs", code));
    const view = await ann.state((r) => r.phase === "over");
    expect(view.gameId).toMatch(/^g_/);
    expect((await savedFriendsGame(view.gameId!)).players).toEqual([
      { name: "Ann", place: 1 },
      { name: "Cat", place: 1 },
    ]);
  });

  it("ignores claims outside a round", async () => {
    const { players } = await lobby("Ann");
    players[0].send({ type: "claim", word: "tide" });
    players[0].send({ type: "settings", settings: { size: 6, seconds: 60 } });
    const view = await players[0].state((r) => r.settings.size === 6);
    expect(view.claims).toEqual([]);
  });

  it("lets a player back in with their token, keeping their score", async () => {
    const { code, players } = await lobby("Ann", "Bob");
    players[0].send({ type: "start" });
    const view = await players[0].state((r) => r.phase === "playing");
    await skipCountdown(code);
    const word = view.grid!.words[0];
    players[1].send({ type: "claim", word });
    await claimed(players[1]);
    await drop("dibs", code, players[1]);
    const back = await join(code, "", { token: players[1].token });
    const again = await back.state((r) => r.players[1].connected);
    expect(again.players[1].score).toBe(wordPoints(view.grid!, word));
  });

  it("kicks a player, and passes on the host when they leave", async () => {
    const { code, players } = await lobby("Ann", "Bob", "Cat");
    players[0].send({ type: "kick", playerId: players[2].id });
    let view = await players[1].state((r) => r.players.length === 2);
    players[0].send({ type: "leave" });
    view = await players[1].state((r) => r.players.length === 1);
    expect(view.players[0]).toMatchObject({ name: "Bob", isHost: true });
    expect(await readRoom("dibs", code)).not.toBeNull();
  });

  it("keeps the host through a short drop, and passes the controls on after a minute away", async () => {
    const { code, players } = await lobby("Ann", "Bob");
    await drop("dibs", code, players[0]);
    let view = await players[1].state((r) => !r.players[0].connected);
    expect(view.players.map((p) => p.isHost)).toEqual([true, false]);

    await editRoom<{ players: { awayAt?: number }[] }>("dibs", code, (r) => (r.players[0].awayAt = Date.now() - 61_000));
    await runDurableObjectAlarm(roomStub("dibs", code));
    view = await players[1].state((r) => r.players[1].isHost);
    expect(view.players[0].isHost).toBe(false);

    const back = await join(code, "", { token: players[0].token });
    view = await back.state((r) => r.players[0].connected);
    expect(view.players.map((p) => p.isHost)).toEqual([true, false]);
  });

  it("deletes a room that's been empty for half an hour", async () => {
    const { code, players } = await lobby("Ann");
    await drop("dibs", code, players[0]);
    await editRoom<{ emptySince: number }>("dibs", code, (r) => (r.emptySince = Date.now() - 31 * 60 * 1000));
    await runDurableObjectAlarm(roomStub("dibs", code));
    expect(await readRoom("dibs", code)).toBeNull();
  });
});

describe("stats", () => {
  /** Play a round in a fresh room: each player claims the words listed for them, then the clock runs out. */
  async function round(claims: number[]): Promise<string[]> {
    const names = claims.map((_, i) => ["Ann", "Bob", "Cat"][i]);
    const { code, players, cookies } = await lobby(...names);
    players[0].send({ type: "start" });
    const view = await players[0].state((r) => r.phase === "playing");
    await skipCountdown(code);
    // Words all worth the same, so more words always means more points (grids are random: take the biggest such set).
    const grid = view.grid!;
    const byPoints = new Map<number, string[]>();
    for (const w of grid.words.filter((w) => w !== grid.hidden))
      byPoints.set(wordPoints(grid, w), [...(byPoints.get(wordPoints(grid, w)) ?? []), w]);
    const words = [...byPoints.values()].sort((a, b) => b.length - a.length)[0];
    let next = 0;
    for (const [i, n] of claims.entries())
      for (let k = 0; k < n; k++) {
        players[i].send({ type: "claim", word: words[next++] });
        await claimed(players[i]);
      }
    await editRoom<{ deadline: number }>("dibs", code, (r) => (r.deadline = Date.now() - 1));
    await runDurableObjectAlarm(roomStub("dibs", code));
    await players[0].state((r) => r.phase === "over");
    return cookies;
  }

  it("counts games with friends and your places, not solo games or the Daily", async () => {
    // Ann wins one (2 words to 1), loses one (0 to 1), ties one for first (1 each); then plays alone.
    const won = await round([2, 1]);
    const lost = await round([0, 1]);
    const tied = await round([1, 1]);
    await round([3]);
    // A Daily doesn't count either.
    expect((await post(`/api/dibs/daily/${day}/finish`, won[0], { words: [] })).status).toBe(200);
    for (const [cookies, ann] of [
      [won, { played: 1, first: 1, second: 0, third: 0 }],
      [lost, { played: 1, first: 0, second: 1, third: 0 }],
      [tied, { played: 1, first: 1, second: 0, third: 0 }],
    ] as const)
      expect(await getJson("/api/dibs/stats", cookies[0])).toEqual(ann);
    expect(await getJson("/api/dibs/stats", won[1])).toEqual({ played: 1, first: 0, second: 1, third: 0 });
  });

  it("is all zeros for someone new, or with no session", async () => {
    const guest = await newGuest();
    expect(await getJson("/api/dibs/stats", guest.cookie)).toEqual({ played: 0, first: 0, second: 0, third: 0 });
    expect(await getJson("/api/dibs/stats")).toEqual({ played: 0, first: 0, second: 0, third: 0 });
  });

  it("lets your browser keep them a few minutes, and only for you", async () => {
    const guest = await newGuest();
    const res = await call("/api/dibs/stats?since=123", { cookie: guest.cookie });
    expect(res.headers.get("cache-control")).toBe("private, max-age=300");
    expect(res.headers.get("vary")).toBe("Cookie");
  });
});
