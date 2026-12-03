// Slice rooms (slice-room.ts): turns, lives, right and wrong answers, skipping, timers, saving, and the daily pie.
import { runDurableObjectAlarm } from "cloudflare:test";
import { describe, expect, it } from "vitest";
import type { RoomView } from "../src/games/slice/protocol";
import { getCategory, type Category } from "../src/games/slice/categories";
import { LISTS } from "../src/games/slice/lists";
import { dailyDay } from "../src/lib/daily/daily";
import type { DailyResults, SliceGameResult } from "../src/lib/apiTypes";
import { DEFAULT_NAMES } from "../src/lib/rooms/names";
import { connect, getJson, newGuest } from "./test/helpers";
import { createRoom, drop, editRoom, eventually, join as joinRoom, type Player, readRoom, refused, roomStub, welcome } from "./test/rooms";

type P = Player<RoomView>;
const join = (code: string, name: string, opts?: { cookie?: string; token?: string }) => joinRoom<RoomView>("slice", code, name, opts);
const phase = (p: RoomView["phase"]) => (r: RoomView) => r.phase === p;
const category = (view: RoomView): Category => getCategory(view.category!.id)!;

/** Naming answer `i` of the category on screen. */
function right(view: RoomView, i: number): Record<string, unknown> {
  const c = category(view);
  return c.list ? { type: "guess", pick: c.answers[i].id } : { type: "guess", text: c.answers[i].label };
}

/** A wrong answer for the category on screen (the `n`th one, so several can be different). */
function wrong(view: RoomView, n = 0): Record<string, unknown> {
  const c = category(view);
  if (!c.list) return { type: "guess", text: `Qzxv Nothing ${"abcdefgh"[n]}` };
  const answerIds = new Set(c.answers.flatMap((a) => [a.id, ...(a.altIds ?? [])]));
  return { type: "guess", pick: LISTS[c.list].options.filter((o) => !answerIds.has(o.id))[n].id };
}

async function lobby(...names: string[]): Promise<{ code: string; players: P[]; cookies: string[] }> {
  const code = await createRoom("slice");
  const players: P[] = [];
  const cookies: string[] = [];
  for (const name of names) {
    const guest = await newGuest();
    cookies.push(guest.cookie);
    players.push(await join(code, name, { cookie: guest.cookie }));
  }
  return { code, players, cookies };
}

/** Start the game, and skip its 3-2-1 countdown (see "counts down before the first turn"). */
async function start(host: P, settings = { rounds: 5, timer: 0, lives: 1 }): Promise<RoomView> {
  host.send({ type: "settings", settings });
  host.send({ type: "start" });
  const view = await host.state(phase("turns"));
  await editRoom<{ startsAt: number | null; deadline: number | null }>("slice", view.code, (r) => {
    if (r.deadline && r.startsAt) r.deadline -= r.startsAt - Date.now();
    r.startsAt = Date.now() - 1;
  });
  return view;
}

/** Whose turn it is, as a player. */
const turnOf = (players: P[], view: RoomView) => players.find((p) => p.id === view.turn)!;

describe("a TV showing the room", () => {
  /** Connect a TV to the room, and wait for its first look at the room (or its error). */
  async function tv(code: string): Promise<{ client: Awaited<ReturnType<typeof connect>>; first: Record<string, unknown> }> {
    const client = await connect(`/api/slice/rooms/${code}/ws?screen=1`);
    return { client, first: await client.next((m) => m.type === "state" || m.type === "error") };
  }

  it("gets every update without being a player, and phones hear it's there", async () => {
    const { code, players } = await lobby("Ann", "Bob");
    const screen = await tv(code);
    expect(screen.first).toMatchObject({ type: "state", you: "", room: { screens: 1 } });
    expect((screen.first.room as RoomView).players.map((p) => p.name)).toEqual(["Ann", "Bob"]);
    expect((await players[1].state((r) => r.screens === 1)).players).toHaveLength(2);
    // It sees the game start, and sending anything does nothing.
    screen.client.send({ type: "start" });
    await start(players[0]);
    await screen.client.next((m) => m.type === "state" && (m.room as RoomView).phase === "turns");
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
    const code = await createRoom("slice");
    const screen = await tv(code);
    const longAgo = (r: { emptySince: number | null } | null) => {
      if (r) r.emptySince = Date.now() - 60 * 60 * 1000;
    };
    await editRoom("slice", code, longAgo);
    await runDurableObjectAlarm(roomStub("slice", code));
    expect(await readRoom("slice", code)).not.toBeNull();
    // The first to join is the host.
    const ann = await join(code, "Ann");
    expect((await ann.state((r) => r.players.length === 1)).players[0].isHost).toBe(true);
    ann.send({ type: "leave" });
    // The TV's gone: the room goes too.
    screen.client.ws.close(1000);
    await eventually(async () => {
      await editRoom("slice", code, longAgo);
      await runDurableObjectAlarm(roomStub("slice", code));
      return (await readRoom("slice", code)) === null;
    });
  });

  it("can't show a room that doesn't exist", async () => {
    expect((await tv("ZZZZ")).first).toMatchObject({ type: "error", error: "no_room" });
  });
});

describe("joining", () => {
  it("gives each player their own color, and the first is the host", async () => {
    const { players } = await lobby("Ann", "Bob", "Cat");
    const view = await players[0].state((r) => r.players.length === 3);
    expect(view.players.map((p) => [p.name, p.isHost, p.color])).toEqual([
      ["Ann", true, 0],
      ["Bob", false, 1],
      ["Cat", false, 2],
    ]);
    expect(view.settings).toEqual({ rounds: 5, timer: 30, lives: 3, mode: "turns", raceTimer: 90 });
  });

  it("refuses a ninth player", async () => {
    const { code } = await lobby("Ann", "Bob", "Cat", "Dee", "Eve", "Fay", "Gus", "Hal");
    expect(await refused("slice", code, "Ivy")).toBe("room_full");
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

  it("lets someone join mid-category, last in the turn order, with full lives", async () => {
    const { code, players } = await lobby("Ann");
    await start(players[0], { rounds: 5, timer: 0, lives: 2 });
    const bob = await join(code, "Bob");
    const view = await bob.state();
    expect(view.order).toEqual([players[0].id, bob.id]);
    expect(view.lives[bob.id]).toBe(2);
  });
});

describe("playing", () => {
  it("scores right answers, costs a life for wrong ones, and passes the turn", async () => {
    const { players } = await lobby("Ann", "Bob");
    let view = await start(players[0], { rounds: 5, timer: 0, lives: 2 });
    const first = turnOf(players, view);
    const second = players.find((p) => p !== first)!;
    const c = category(view);

    // Only the player whose turn it is can guess. A guess out of turn (usually one that arrived too late) says so.
    second.send(right(view, 0));
    expect(await second.next((m) => m.type === "notice")).toMatchObject({ message: "Too late: your turn had ended." });
    first.send(right(view, 0));
    view = await first.state((r) => r.log.length === 1);
    expect(view.log[0]).toEqual({ playerId: first.id, result: "right", label: c.answers[0].label, points: c.answers[0].points });
    expect(view.players.find((p) => p.id === first.id)!.score).toBe(c.answers[0].points);
    expect(view.category!.answers).toEqual([expect.objectContaining({ id: c.answers[0].id, foundBy: first.id })]);
    expect(view.category!.remaining).toBe(c.answers.length - 1);
    expect(view.turn).toBe(second.id);

    // An answer that's been found, or a wrong one already tried, doesn't cost a turn.
    second.send(right(view, 0));
    expect(await second.next((m) => m.type === "notice")).toMatchObject({ message: expect.stringContaining("has already been guessed") });
    second.send(wrong(view));
    view = await second.state((r) => r.log.length === 2);
    expect(view.lives[second.id]).toBe(1);
    expect(view.wrongIds).toHaveLength(1);
    first.send(wrong(view));
    expect(await first.next((m) => m.type === "notice")).toMatchObject({ message: expect.stringContaining("has already been guessed") });
    expect(view.turn).toBe(first.id);
  });

  it("ends a category when every answer is found, showing them all", async () => {
    const { players } = await lobby("Ann");
    let view = await start(players[0]);
    const c = category(view);
    for (let i = 0; i < c.answers.length; i++) {
      players[0].send(right(view, i));
      view = await players[0].state((r) => r.log.length === i + 1 || r.phase === "reveal");
    }
    expect(view.phase).toBe("reveal");
    expect(view.players[0].score).toBe(100);
    expect(view.category!.answers.map((a) => a.points)).toEqual(c.answers.map((a) => a.points));
  });

  it("plays a whole game, saving it as soon as the last category ends", async () => {
    const { players, cookies } = await lobby("Ann", "Bob");
    let view = await start(players[0]);
    for (let round = 0; round < 5; round++) {
      // Lives: 1 each, so two wrong answers end the category.
      for (let n = 0; n < 2; n++) {
        turnOf(players, view).send(wrong(view, n));
        view = await players[0].state((r) => r.phase === "reveal" || r.log.length === n + 1);
      }
      expect(view.phase).toBe("reveal");
      if (round < 4) {
        players[0].send({ type: "next" });
        view = await players[0].state(phase("turns"));
      }
    }
    const saved = await readRoom<{ gameId: string }>("slice", view.code);
    expect(saved!.gameId).toMatch(/^g_/);
    players[0].send({ type: "next" });
    view = await players[0].state(phase("finished"));
    expect(view.gameId).toBe(saved!.gameId);
    const game = await getJson<SliceGameResult>(`/api/games/${view.gameId}`, cookies[1]);
    expect(game.categories).toHaveLength(5);
    expect(game.players.map((p) => p.score)).toEqual([0, 0]);
    expect(game.colors).toEqual({ Ann: 0, Bob: 1 });
  });

  it("puts the lowest total first after the first category", async () => {
    const { players } = await lobby("Ann", "Bob");
    let view = await start(players[0]);
    const scorer = turnOf(players, view);
    scorer.send(right(view, 0));
    view = await players[0].state((r) => r.log.length === 1);
    for (let n = 0; n < 2; n++) {
      turnOf(players, view).send(wrong(view, n));
      view = await players[0].state((r) => r.phase === "reveal" || r.log.length === n + 2);
    }
    players[0].send({ type: "next" });
    view = await players[0].state(phase("turns"));
    expect(view.order[1]).toBe(scorer.id);
  });

  it("lets the host skip a category, taking back its points", async () => {
    const { players } = await lobby("Ann");
    let view = await start(players[0], { rounds: 5, timer: 0, lives: 3 });
    const skipped = view.category!;
    players[0].send(right(view, 0));
    view = await players[0].state((r) => r.log.length === 1);
    expect(view.canSkip).toBe(true);
    players[0].send({ type: "skip" });
    view = await players[0].state((r) => r.category!.id !== skipped.id);
    expect(view.skipped).toBe(skipped.title);
    expect(view.players[0].score).toBe(0);
    expect(view.round).toBe(0);
  });

  it("costs a life when the turn's timer runs out", async () => {
    const { code, players } = await lobby("Ann");
    let view = await start(players[0], { rounds: 5, timer: 30, lives: 2 });
    expect(view.deadline).toBeGreaterThan(Date.now());
    await editRoom<{ deadline: number }>("slice", code, (r) => (r.deadline = Date.now() - 1000));
    await runDurableObjectAlarm(roomStub("slice", code));
    view = await players[0].state((r) => r.log.length === 1);
    expect(view.log[0]).toMatchObject({ result: "timeout", points: 0 });
    expect(view.lives[players[0].id]).toBe(1);
  });

  it("goes back to the lobby to play again", async () => {
    const { players } = await lobby("Ann");
    let view = await start(players[0]);
    for (let round = 0; round < 5; round++) {
      players[0].send(wrong(view));
      view = await players[0].state(phase("reveal"));
      players[0].send({ type: "next" });
      view = await players[0].state((r) => r.phase !== "reveal");
    }
    expect(view.phase).toBe("finished");
    // Played alone, so it isn't kept.
    expect(view.gameId).toBeNull();
    expect((await readRoom<{ gameId: string | null }>("slice", view.code))!.gameId).toBeNull();
    players[0].send({ type: "playAgain" });
    view = await players[0].state(phase("lobby"));
    expect(view.category).toBeNull();
    expect(view.gameId).toBeNull();
  });

  it("plays again straight from the results, with the same settings", async () => {
    const { players } = await lobby("Ann");
    let view = await start(players[0], { rounds: 5, timer: 45, lives: 1 });
    for (let round = 0; round < 5; round++) {
      players[0].send(wrong(view));
      view = await players[0].state(phase("reveal"));
      players[0].send({ type: "next" });
      view = await players[0].state((r) => r.phase !== "reveal");
    }
    expect(view.phase).toBe("finished");
    players[0].send({ type: "start" });
    view = await players[0].state(phase("turns"));
    expect(view.round).toBe(0);
    expect(view.gameId).toBeNull();
    expect(view.settings).toEqual({ rounds: 5, timer: 45, lives: 1, mode: "turns", raceTimer: 90 });
  });
});

describe("a race", () => {
  const race = { rounds: 5, timer: 30, lives: 2, mode: "race", raceTimer: 90 } as const;

  it("lets everyone guess at once: the first to name an answer gets it", async () => {
    const { players } = await lobby("Ann", "Bob");
    const [ann, bob] = players;
    let view = await start(ann, { ...race });
    expect(view).toMatchObject({ turn: null, settings: { mode: "race", raceTimer: 90 } });
    expect(view.deadline! - Date.now()).toBeGreaterThan(80_000);
    // Bob goes first, then Ann: no turns.
    bob.send(right(view, 0));
    view = await ann.state((r) => r.log.length === 1);
    ann.send(right(view, 1));
    view = await bob.state((r) => r.log.length === 2);
    expect(view.category!.answers.map((a) => a.foundBy)).toEqual([bob.id, ann.id]);
    expect(view.turn).toBeNull();
    // Too slow: Bob got it first. That costs nothing.
    ann.send(right(view, 0));
    expect(await ann.next((m) => m.type === "notice")).toMatchObject({ message: expect.stringContaining("Bob got") });
    // A wrong answer costs a heart; the same wrong answer from someone else doesn't.
    ann.send(wrong(view));
    view = await bob.state((r) => r.log.length === 3);
    expect(view.lives).toEqual({ [ann.id]: 1, [bob.id]: 2 });
    bob.send(wrong(view));
    expect(await bob.next((m) => m.type === "notice")).toMatchObject({ message: expect.stringContaining("has already been guessed") });
    expect((await readRoom<{ lives: Record<string, number> }>("slice", view.code))!.lives[bob.id]).toBe(2);
  });

  it("closes your box once you're out, and ends when nobody has a heart left", async () => {
    const { players } = await lobby("Ann", "Bob");
    const [ann, bob] = players;
    let view = await start(ann, { ...race, lives: 1 });
    ann.send(wrong(view, 0));
    view = await bob.state((r) => r.log.length === 1);
    // Ann's out: her guesses are ignored.
    ann.send(right(view, 0));
    bob.send(wrong(view, 1));
    view = await ann.state(phase("reveal"));
    expect(view.category!.answers.every((a) => !a.foundBy)).toBe(true);
    expect(view.log).toHaveLength(2);
  });

  it("ends when its clock runs out, and counts down to every category", async () => {
    const { code, players } = await lobby("Ann", "Bob");
    const [ann, bob] = players;
    const view = await start(ann, { ...race });
    bob.send(right(view, 0));
    await ann.state((r) => r.log.length === 1);
    await editRoom<{ deadline: number }>("slice", code, (r) => (r.deadline = Date.now() - 1000));
    await runDurableObjectAlarm(roomStub("slice", code));
    const over = await ann.state(phase("reveal"));
    expect(over.lives).toEqual({ [ann.id]: 2, [bob.id]: 2 });
    ann.send({ type: "next" });
    const next = await bob.state(phase("turns"));
    expect(next.startsAt! - Date.now()).toBeGreaterThan(1000);
    expect(next.deadline! - next.startsAt!).toBe(90_000);
    // Before the countdown's over, guesses don't count.
    bob.send(right(next, 0));
    await ann.state();
    expect((await readRoom<{ log: unknown[] }>("slice", code))!.log).toHaveLength(0);
  });

  it("pauses its clock while everyone's away, and starts it again with the time it had", async () => {
    const { code, players } = await lobby("Ann");
    const [ann] = players;
    await start(ann, { ...race });
    const left = (await readRoom<{ deadline: number }>("slice", code))!.deadline - Date.now();
    await drop("slice", code, ann);
    const paused = await readRoom<{ deadline: number | null; pausedLeft: number }>("slice", code);
    expect(paused!.deadline).toBeNull();
    expect(Math.abs(paused!.pausedLeft - left)).toBeLessThan(2000);
    const back = await join(code, "Ann", { token: ann.token });
    const again = await back.state();
    expect(Math.abs(again.deadline! - Date.now() - left)).toBeLessThan(2000);
  });
});

describe("starting", () => {
  it("keeps both of two quick setting changes: each sends only what changed", async () => {
    const { players } = await lobby("Ann");
    players[0].send({ type: "settings", settings: { lives: 1 } });
    players[0].send({ type: "settings", settings: { mode: "race" } });
    const view = await players[0].state((r) => r.settings.mode === "race");
    expect(view.settings).toEqual({ rounds: 5, timer: 30, lives: 1, mode: "race", raceTimer: 90 });
  });

  it("counts down before the first turn: no guesses until then, and the turn's clock starts after", async () => {
    const { players } = await lobby("Ann");
    players[0].send({ type: "settings", settings: { rounds: 5, timer: 30, lives: 1 } });
    players[0].send({ type: "start" });
    const view = await players[0].state(phase("turns"));
    expect(view.startsAt! - Date.now()).toBeGreaterThan(2_000);
    expect(view.deadline).toBe(view.startsAt! + 30_000);
    // Too early: nothing happens.
    players[0].send(right(view, 0));
    await new Promise((done) => setTimeout(done, 100));
    expect((await readRoom<{ log: unknown[] }>("slice", view.code))?.log).toEqual([]);
  });
});

describe("leaving and dropping out", () => {
  it("keeps the host through a short drop, then hands the controls on, and back when they return", async () => {
    const { code, players } = await lobby("Ann", "Bob");
    const [ann, bob] = players;
    await drop("slice", code, ann);
    let view = await bob.state((r) => !r.players[0].connected);
    expect(view.players.map((p) => p.isHost)).toEqual([true, false]);
    await editRoom<{ players: { awayAt?: number }[] }>("slice", code, (r) => (r.players[0].awayAt = Date.now() - 61_000));
    await runDurableObjectAlarm(roomStub("slice", code));
    view = await bob.state((r) => r.players[1].isHost);
    expect(view.players[0].isHost).toBe(false);
    const back = await join(code, "", { token: ann.token });
    view = await back.state((r) => r.players[0].connected);
    expect(view.players.map((p) => p.isHost)).toEqual([true, false]);
  });

  it("skips a player who drops out on their turn, after a grace period", async () => {
    const { code, players } = await lobby("Ann", "Bob");
    const view = await start(players[0]);
    const gone = turnOf(players, view);
    const stays = players.find((p) => p !== gone)!;
    await drop("slice", code, gone);
    const room = await readRoom<{ skipAt: number }>("slice", code);
    expect(room!.skipAt).toBeGreaterThan(Date.now());
    await editRoom<{ skipAt: number }>("slice", code, (r) => (r.skipAt = Date.now() - 1));
    await runDurableObjectAlarm(roomStub("slice", code));
    const after = await stays.state((r) => r.turn === stays.id);
    expect(after.lives[gone.id]).toBe(1);
  });

  it("passes the turn when a player leaves on it, and keeps their points", async () => {
    const { code, players } = await lobby("Ann", "Bob");
    let view = await start(players[0], { rounds: 5, timer: 0, lives: 3 });
    const leaver = turnOf(players, view);
    const stays = players.find((p) => p !== leaver)!;
    leaver.send(right(view, 0));
    view = await stays.state((r) => r.log.length === 1);
    stays.send(wrong(view));
    view = await stays.state((r) => r.log.length === 2);
    leaver.send({ type: "leave" });
    view = await stays.state((r) => r.turn === stays.id && !r.players.find((p) => p.id === leaver.id)!.connected);
    const back = await join(code, leaver === players[0] ? "Ann" : "Bob");
    expect(back.id).toBe(leaver.id);
    expect((await back.state()).players.find((p) => p.id === leaver.id)!.score).toBe(category(view).answers[0].points);
  });

  it("kicks a player, and the host passes on when they leave the lobby", async () => {
    const { code, players } = await lobby("Ann", "Bob", "Cat");
    const [ann, bob, cat] = players;
    ann.send({ type: "kick", playerId: cat.id });
    expect((await cat.closed).code).toBe(4002);
    ann.send({ type: "leave" });
    const view = await bob.state((r) => r.players.length === 1);
    expect(view.players[0]).toMatchObject({ name: "Bob", isHost: true });
    bob.send({ type: "leave" });
    await bob.closed;
    expect(await readRoom("slice", code)).toBeNull();
  });

  it("pauses when everyone's gone, and starts again when someone's back", async () => {
    const { code, players } = await lobby("Ann");
    await start(players[0], { rounds: 5, timer: 30, lives: 1 });
    await drop("slice", code, players[0]);
    const paused = await readRoom<{ deadline: number | null; emptySince: number }>("slice", code);
    expect(paused!.deadline).toBeNull();
    const back = await join(code, "", { token: players[0].token });
    const view = await back.state();
    expect(view.turn).toBe(back.id);
    expect(view.deadline).toBeGreaterThan(Date.now());
  });

  it("deletes a room that's been empty for half an hour", async () => {
    const { code, players } = await lobby("Ann");
    await drop("slice", code, players[0]);
    await editRoom<{ emptySince: number }>("slice", code, (r) => (r.emptySince = Date.now() - 31 * 60 * 1000));
    await runDurableObjectAlarm(roomStub("slice", code));
    expect(await readRoom("slice", code)).toBeNull();
  });
});

describe("the daily pie", () => {
  const today = dailyDay();
  const open = async (cookie: string) => welcome<RoomView>(await connect(`/api/slice/daily/${today}/ws?name=Zed`, cookie));

  it("plays today's 5 categories, saves the play, and won't let you play again", async () => {
    const guest = await newGuest();
    const me = await open(guest.cookie);
    let view = await me.state();
    expect(view).toMatchObject({
      code: "PIE",
      phase: "turns",
      totalRounds: 5,
      canSkip: false,
      settings: { rounds: 5, timer: 30, lives: 3 },
    });
    expect(view.daily).toEqual({ day: today, number: 1, saved: false });
    me.send({ type: "skip" });
    me.send({ type: "settings", settings: { rounds: 15, timer: 0, lives: 1 } });
    let scored = 0;
    for (let round = 0; round < 5; round++) {
      me.send(right(view, 0));
      view = await me.state((r) => r.log.length === 1);
      scored += category(view).answers[0].points;
      for (let n = 0; n < 3; n++) {
        me.send(wrong(view, n));
        view = await me.state((r) => r.phase === "reveal" || r.log.length === n + 2);
      }
      expect(view.phase).toBe("reveal");
      me.send({ type: "next" });
      view = await me.state((r) => r.phase !== "reveal");
    }
    expect(view.phase).toBe("finished");
    expect(view.daily!.saved).toBe(true);
    expect(view.players[0].score).toBe(scored);
    const results = await getJson<DailyResults>(`/api/slice/daily/${today}/results`, guest.cookie);
    expect(results).toMatchObject({ status: "finished", total: scored });
    const again = await connect(`/api/slice/daily/${today}/ws`, guest.cookie);
    expect(await again.next((m) => m.type === "error")).toEqual({ type: "error", error: "finished" });
  });

  it("starts over if the day's categories changed since the room was set up", async () => {
    const guest = await newGuest();
    const me = await open(guest.cookie);
    const first = await me.state();
    me.send({ type: "leave" });
    await me.closed;
    // A finished pie of the day's old categories, saved, whose play has since been deleted.
    await editRoom<{ categoryIds: string[]; phase: string; gameId: string }>("slice", `daily:${today}:${guest.id}`, (r) => {
      r.categoryIds = [...r.categoryIds.slice(1), r.categoryIds[0]];
      r.phase = "finished";
      r.gameId = "old";
    });
    const back = await open(guest.cookie);
    const view = await back.state();
    expect(view).toMatchObject({ round: 0, daily: { saved: false } });
    expect(view.lives[back.id]).toBe(3);
    expect(view.category!.id).toBe(first.category!.id);
  });

  it("costs a heart to leave on your turn, then waits for you", async () => {
    const guest = await newGuest();
    const me = await open(guest.cookie);
    await me.state();
    me.send({ type: "leave" });
    await me.closed;
    const back = await open(guest.cookie);
    const view = await back.state();
    expect(view.lives[back.id]).toBe(2);
    expect(view.log[0]).toMatchObject({ result: "timeout" });
    expect(view.turn).toBe(back.id);
  });

  it("finishes and saves a pie started back when it had 10 categories, if it's past the first 5", async () => {
    const guest = await newGuest();
    const me = await open(guest.cookie);
    const view = await me.state();
    const name = `daily:${today}:${guest.id}`;
    await drop("slice", name, me);
    // An old 10-category pie, on its 7th category, with the first answer of the first category found.
    await editRoom<{
      categoryIds: string[];
      round: number;
      history: { categoryId: string; foundBy: (string | null)[]; log: unknown[] }[];
      settings: { rounds: number };
    }>("slice", name, (r) => {
      const extra = ["populous-countries", "biggest-countries"].filter((id) => !r.categoryIds.includes(id));
      r.categoryIds = [...r.categoryIds, ...extra, ...r.categoryIds].slice(0, 10);
      r.settings.rounds = 10;
      r.round = 6;
      r.history = r.categoryIds.slice(0, 6).map((id, i) => ({
        categoryId: id,
        foundBy: getCategory(id)!.answers.map((_, j) => (i === 0 && j === 0 ? me.id : null)),
        log: [],
      }));
    });
    const back = await open(guest.cookie);
    const after = await back.state();
    expect(after).toMatchObject({ phase: "finished", totalRounds: 5, daily: { saved: true } });
    expect(after.players[0].score).toBe(getCategory(view.category!.id)!.answers[0].points);
  });

  it("deletes a finished pie once it's been empty a while, but never an unfinished one", async () => {
    const guest = await newGuest();
    const me = await open(guest.cookie);
    await me.state();
    const name = `daily:${today}:${guest.id}`;
    await drop("slice", name, me);
    await editRoom<{ emptySince: number }>("slice", name, (r) => (r.emptySince = 0));
    await runDurableObjectAlarm(roomStub("slice", name));
    expect(await readRoom("slice", name)).not.toBeNull();
  });
});
