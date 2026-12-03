// Ballpark rooms (ballpark-room.ts): joining, playing, timers, leaving, saving, and the one-player Daily rooms.
import { env, runDurableObjectAlarm } from "cloudflare:test";
import { DEFAULT_NAMES } from "../src/lib/rooms/names";
import { describe, expect, it } from "vitest";
import type { PublicQuestion, RoomView } from "../src/games/ballpark/protocol";
import { PICKERS } from "../src/games/ballpark/pickers";
import { resolveQuestion } from "../src/games/ballpark/generated";
import { scoreGuess } from "../src/games/ballpark/scoring";
import { dailyDay } from "../src/lib/daily/daily";
import type { DailyResults } from "../src/lib/apiTypes";
import { connect, getJson, newGuest } from "./test/helpers";
import { createRoom, drop, editRoom, eventually, join as joinRoom, readRoom, refused, roomStub, welcome, type Player } from "./test/rooms";

type P = Player<RoomView>;
const join = (code: string, name: string, opts?: { cookie?: string; token?: string }) => joinRoom<RoomView>("ballpark", code, name, opts);
const phase = (p: RoomView["phase"]) => (r: RoomView) => r.phase === p;

/** A guess that works for the question: a number, or (for pick questions) the first option. */
function guessFor(q: PublicQuestion, value = 1): Record<string, unknown> {
  return q.pick ? { type: "guess", pick: PICKERS[q.pick].options[0].id } : { type: "guess", value };
}

/** A lobby with these players (the first is the host), each a guest with a session. */
async function lobby(...names: string[]): Promise<{ code: string; players: P[]; cookies: string[] }> {
  const code = await createRoom("ballpark");
  const players: P[] = [];
  const cookies: string[] = [];
  for (const name of names) {
    const guest = await newGuest();
    cookies.push(guest.cookie);
    players.push(await join(code, name, { cookie: guest.cookie }));
  }
  return { code, players, cookies };
}

/** Start a game from the lobby (as the host) and wait for its first question. */
async function start(host: P, settings = { rounds: 5, timer: 0 }): Promise<RoomView> {
  host.send({ type: "settings", settings });
  host.send({ type: "start" });
  return host.state(phase("question"));
}

describe("joining", () => {
  it("welcomes players, makes the first the host, and shows everyone the lobby", async () => {
    const { players } = await lobby("Ann", "Bob");
    const [ann, bob] = players;
    const view = await ann.state((r) => r.players.length === 2);
    expect(view.phase).toBe("lobby");
    expect(view.players.map((p) => [p.name, p.isHost, p.connected])).toEqual([
      ["Ann", true, true],
      ["Bob", false, true],
    ]);
    expect((await bob.state()).players).toHaveLength(2);
  });

  it("refuses a ninth player", async () => {
    const { code } = await lobby("Ann", "Bob", "Cat", "Dee", "Eve", "Fay", "Gus");
    await join(code, "Hal");
    expect(await refused("ballpark", code, "Ivy")).toBe("room_full");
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

  it("lets a player back in with their token, or the same session under the same name", async () => {
    const { code, players, cookies } = await lobby("Ann");
    const again = await join(code, "", { token: players[0].token });
    expect(again.id).toBe(players[0].id);
    expect((await players[0].closed).code).toBe(4001);
    const sameSession = await join(code, "Ann", { cookie: cookies[0] });
    expect(sameSession.id).toBe(players[0].id);
  });
});

describe("playing", () => {
  it("plays a whole game, scores each guess, and saves it to both players' history", async () => {
    const { players, cookies } = await lobby("Ann", "Bob");
    const [ann, bob] = players;
    let view = await start(ann);
    expect(view.totalRounds).toBe(5);
    for (let round = 0; round < 5; round++) {
      const q = view.question!;
      ann.send(guessFor(q, 10));
      // Bob sees that Ann has answered, but not her guess.
      const seen = await bob.state((r) => r.players.some((p) => p.answered));
      expect(seen.yourGuess).toBeNull();
      expect(JSON.stringify(seen)).not.toContain('"reveal":{');
      bob.send(guessFor(q, 1000));
      view = await ann.state(phase("reveal"));
      const answer = resolveQuestion(q.id)!;
      expect(view.reveal!.answer).toBe(answer.answer);
      if (!q.pick)
        expect(view.reveal!.results.find((r) => r.playerId === ann.id)!.points).toBe(
          scoreGuess(10, answer.answer, answer.unit, answer.spread),
        );
      ann.send({ type: "next" });
      view = await ann.state((r) => r.phase === "question" || r.phase === "finished");
    }
    expect(view.phase).toBe("finished");
    expect(view.gameId).toMatch(/^g_/);
    const total = view.players.find((p) => p.name === "Ann")!.score;
    for (const cookie of cookies) {
      const [game] = await getJson<{ id: string; playerCount: number }[]>("/api/me/games", cookie);
      expect(game).toMatchObject({ id: view.gameId, playerCount: 2 });
    }
    const saved = await getJson<{ players: { name: string; score: number }[]; questions: unknown[] }>(`/api/games/${view.gameId}`);
    expect(saved.questions).toHaveLength(5);
    expect(saved.players.find((p) => p.name === "Ann")!.score).toBe(total);
  });

  it("only lets the host change settings, start and move on", async () => {
    const { players } = await lobby("Ann", "Bob");
    const [ann, bob] = players;
    bob.send({ type: "settings", settings: { rounds: 15, timer: 60 } });
    bob.send({ type: "start" });
    ann.send({ type: "settings", settings: { rounds: 7, timer: 30 } });
    ann.send({ type: "settings", settings: { rounds: 15, timer: 45 } });
    const view = await ann.state((r) => r.settings.rounds === 15);
    expect(view.settings).toEqual({ rounds: 15, timer: 45 });
    expect(view.phase).toBe("lobby");
    ann.send({ type: "start" });
    const { question } = await bob.state(phase("question"));
    ann.send(guessFor(question!));
    bob.send(guessFor(question!));
    await bob.state(phase("reveal"));
    bob.send({ type: "next" });
    ann.send({ type: "kick", playerId: bob.id });
    expect((await ann.state((r) => r.players.length === 1)).round).toBe(0);
  });

  it("keeps both of two quick setting changes: each sends only what changed", async () => {
    const [ann] = (await lobby("Ann", "Bob")).players;
    ann.send({ type: "settings", settings: { rounds: 5 } });
    ann.send({ type: "settings", settings: { timer: 0 } });
    expect((await ann.state((r) => r.settings.timer === 0)).settings).toEqual({ rounds: 5, timer: 0 });
    // One that doesn't fit changes nothing.
    ann.send({ type: "settings", settings: { rounds: 7 as 5 } });
    ann.send({ type: "settings", settings: { timer: 30 } });
    expect((await ann.state((r) => r.settings.timer === 30)).settings).toEqual({ rounds: 5, timer: 30 });
  });

  it("ignores guesses that can't count", async () => {
    const { players } = await lobby("Ann", "Bob");
    const [ann] = players;
    const view = await start(ann);
    const q = view.question!;
    ann.send(q.pick ? { type: "guess", pick: "not-an-option" } : { type: "guess", value: -5 });
    ann.send({ type: "guess", value: "lots" });
    ann.send("not json");
    ann.send({ type: "dance" });
    ann.send(guessFor(q, 3));
    const after = await ann.state((r) => r.yourGuess != null);
    expect(after.phase).toBe("question");
    if (!q.pick) expect(after.yourGuess).toBe(3);
  });

  it("reveals the answer when the timer runs out, scoring 0 for no guess", async () => {
    const { code, players } = await lobby("Ann");
    const view = await start(players[0], { rounds: 5, timer: 30 });
    expect(view.deadline).toBeGreaterThan(Date.now());
    await editRoom<{ deadline: number }>("ballpark", code, (r) => (r.deadline = Date.now() - 1000));
    expect(await runDurableObjectAlarm(roomStub("ballpark", code))).toBe(true);
    const revealed = await players[0].state(phase("reveal"));
    expect(revealed.reveal!.results).toEqual([{ playerId: players[0].id, guess: null, points: 0 }]);
  });

  it("goes back to the lobby to play again, with scores reset", async () => {
    const { players } = await lobby("Ann");
    const [ann] = players;
    let view = await start(ann);
    for (let i = 0; i < 5; i++) {
      ann.send(guessFor(view.question!, 50));
      await ann.state(phase("reveal"));
      ann.send({ type: "next" });
      view = await ann.state((r) => r.phase !== "reveal");
    }
    expect(view.phase).toBe("finished");
    // Played alone, so it isn't kept.
    expect(view.gameId).toBeNull();
    ann.send({ type: "playAgain" });
    view = await ann.state(phase("lobby"));
    expect(view.players[0].score).toBe(0);
    expect(view.gameId).toBeNull();
  });

  it("plays again straight from the results, with the same settings and scores reset", async () => {
    const { players } = await lobby("Ann");
    const [ann] = players;
    let view = await start(ann);
    for (let i = 0; i < 5; i++) {
      ann.send(guessFor(view.question!, 50));
      await ann.state(phase("reveal"));
      ann.send({ type: "next" });
      view = await ann.state((r) => r.phase !== "reveal");
    }
    expect(view.phase).toBe("finished");
    const settings = view.settings;
    ann.send({ type: "start" });
    view = await ann.state(phase("question"));
    expect(view.round).toBe(0);
    expect(view.players[0].score).toBe(0);
    expect(view.gameId).toBeNull();
    expect(view.settings).toEqual(settings);
  });

  it("doesn't save a game nobody with a session played", async () => {
    const code = await createRoom("ballpark");
    const ann = await join(code, "Ann");
    let view = await start(ann);
    for (let i = 0; i < 5; i++) {
      ann.send(guessFor(view.question!));
      await ann.state(phase("reveal"));
      ann.send({ type: "next" });
      view = await ann.state((r) => r.phase !== "reveal");
    }
    expect(view.phase).toBe("finished");
    expect(view.gameId).toBeNull();
  });
});

describe("leaving and dropping out", () => {
  it("keeps the host through a short drop, then hands the controls to the next player", async () => {
    const { code, players } = await lobby("Ann", "Bob");
    const [ann, bob] = players;
    ann.ws.close(1000);
    let view = await bob.state((r) => !r.players[0].connected);
    expect(view.players.map((p) => p.isHost)).toEqual([true, false]);
    await editRoom<{ players: { awayAt?: number }[] }>("ballpark", code, (r) => (r.players[0].awayAt = Date.now() - 61_000));
    await runDurableObjectAlarm(roomStub("ballpark", code));
    view = await bob.state((r) => r.players[1].isHost);
    expect(view.players[0].isHost).toBe(false);
    bob.send({ type: "settings", settings: { rounds: 10, timer: 0 } });
    expect((await bob.state((r) => r.settings.rounds === 10)).settings.timer).toBe(0);
  });

  it("kicks a player out", async () => {
    const { players } = await lobby("Ann", "Bob");
    const [ann, bob] = players;
    ann.send({ type: "kick", playerId: bob.id });
    expect(await bob.next((m) => m.type === "error")).toEqual({ type: "error", error: "kicked" });
    expect((await bob.closed).code).toBe(4002);
    expect((await ann.state((r) => r.players.length === 1)).players[0].name).toBe("Ann");
  });

  it("keeps a player's points when they leave mid-game, for when they come back", async () => {
    const { code, players } = await lobby("Ann", "Bob");
    const [ann, bob] = players;
    const view = await start(ann);
    bob.send(guessFor(view.question!, 7));
    bob.send({ type: "leave" });
    // Ann is the only one left, so her guess ends the question.
    ann.send(guessFor(view.question!, 7));
    const revealed = await ann.state(phase("reveal"));
    const bobScore = revealed.players.find((p) => p.name === "Bob")!.score;
    const back = await join(code, "Bob");
    expect(back.id).toBe(bob.id);
    expect((await back.state()).players.find((p) => p.name === "Bob")!.score).toBe(bobScore);
  });

  it("removes a player who leaves the lobby, and deletes the room when the last one leaves", async () => {
    const { code, players } = await lobby("Ann", "Bob");
    const [ann, bob] = players;
    ann.send({ type: "leave" });
    expect((await ann.closed).code).toBe(1000);
    const view = await bob.state((r) => r.players.length === 1);
    expect(view.players[0]).toMatchObject({ name: "Bob", isHost: true });
    bob.send({ type: "leave" });
    await bob.closed;
    expect(await readRoom("ballpark", code)).toBeNull();
    expect(await refused("ballpark", code, "Cat")).toBe("no_room");
  });

  it("deletes a room that's been empty for half an hour, or never used for ten minutes", async () => {
    const { code, players } = await lobby("Ann");
    await drop("ballpark", code, players[0]);
    await editRoom<{ emptySince: number }>("ballpark", code, (r) => (r.emptySince = Date.now() - 31 * 60 * 1000));
    await runDurableObjectAlarm(roomStub("ballpark", code));
    expect(await readRoom("ballpark", code)).toBeNull();

    const unused = await createRoom("ballpark");
    await editRoom<{ emptySince: number }>("ballpark", unused, (r) => (r.emptySince = Date.now() - 11 * 60 * 1000));
    await runDurableObjectAlarm(roomStub("ballpark", unused));
    expect(await readRoom("ballpark", unused)).toBeNull();
  });

  it("keeps an empty room for a while, in case they're only refreshing", async () => {
    const { code, players } = await lobby("Ann");
    await drop("ballpark", code, players[0]);
    await runDurableObjectAlarm(roomStub("ballpark", code));
    expect(await readRoom("ballpark", code)).not.toBeNull();
    const back = await join(code, "", { token: players[0].token });
    expect(back.id).toBe(players[0].id);
  });
});

describe("a TV showing a room", () => {
  /** Connect a TV to the room, and wait for its first look at the room (or its error). */
  async function tv(code: string): Promise<{ client: Awaited<ReturnType<typeof connect>>; first: Record<string, unknown> }> {
    const client = await connect(`/api/ballpark/rooms/${code}/ws?screen=1`);
    return { client, first: await client.next((m) => m.type === "state" || m.type === "error") };
  }

  it("gets every update without being a player (never anyone's guess before the reveal), and phones hear it's there", async () => {
    const { code, players } = await lobby("Ann", "Bob");
    const screen = await tv(code);
    expect(screen.first).toMatchObject({ type: "state", you: "", room: { screens: 1 } });
    const lobbyView = screen.first.room as RoomView;
    expect(lobbyView.players.map((p) => [p.name, p.color])).toEqual([
      ["Ann", 0],
      ["Bob", 1],
    ]);
    await players[1].state((r) => r.screens === 1);
    // Sending anything does nothing.
    screen.client.send({ type: "start" });
    players[0].send({ type: "start" });
    const q = (await players[0].state(phase("question"))).question!;
    players[0].send(guessFor(q, 5));
    const asked = await screen.client.next((m) => m.type === "state" && (m.room as RoomView).players[0].answered);
    expect((asked.room as RoomView).yourGuess).toBeNull();
    expect((asked.room as RoomView).yourPick).toBeNull();
    players[1].send(guessFor(q, 7));
    const revealed = await screen.client.next((m) => m.type === "state" && (m.room as RoomView).phase === "reveal");
    expect((revealed.room as RoomView).reveal!.results).toHaveLength(2);
  });

  it("can be disconnected by the host, and only the host; and isn't counted once it's gone", async () => {
    const { code, players } = await lobby("Ann", "Bob");
    const screen = await tv(code);
    await players[0].state((r) => r.screens === 1);
    players[1].send({ type: "dropScreens" });
    players[0].send({ type: "dropScreens" });
    expect(await screen.client.next((m) => m.type === "error")).toMatchObject({ error: "kicked" });
    await players[1].state((r) => r.screens === 0);
  });

  it("keeps a room made on the TV when everyone leaves, until the TV goes", async () => {
    const code = await createRoom("ballpark");
    const screen = await tv(code);
    // The first to join is the host.
    const ann = await join(code, "Ann");
    expect((await ann.state((r) => r.players.length === 1)).players[0].isHost).toBe(true);
    ann.send({ type: "leave" });
    await screen.client.next((m) => m.type === "state" && (m.room as RoomView).players.length === 0);
    const longAgo = (r: { emptySince: number | null } | null) => {
      if (r) r.emptySince = Date.now() - 60 * 60 * 1000;
    };
    await editRoom("ballpark", code, longAgo);
    await runDurableObjectAlarm(roomStub("ballpark", code));
    expect(await readRoom("ballpark", code)).not.toBeNull();
    // The TV's gone: the room goes too.
    screen.client.ws.close(1000);
    await eventually(async () => {
      await editRoom("ballpark", code, longAgo);
      await runDurableObjectAlarm(roomStub("ballpark", code));
      return (await readRoom("ballpark", code)) === null;
    });
  });

  it("can't show a room that doesn't exist, or someone's Daily", async () => {
    expect((await tv("ZZZZ")).first).toMatchObject({ type: "error", error: "no_room" });
    const code = await createRoom("ballpark");
    await editRoom<{ daily?: unknown }>("ballpark", code, (r) => (r.daily = { day: "2026-11-22", number: 1, userId: "u" }));
    expect((await tv(code)).first).toMatchObject({ type: "error", error: "no_room" });
  });
});

describe("the Daily", () => {
  const today = dailyDay();

  async function openDaily(cookie: string): Promise<P> {
    return welcome<RoomView>(await connect(`/api/ballpark/daily/${today}/ws?name=Zed`, cookie));
  }

  it("plays today's 5 questions in a one-player room, saves the play, and won't let you play again", async () => {
    const guest = await newGuest();
    const me = await openDaily(guest.cookie);
    let view = await me.state();
    expect(view).toMatchObject({ phase: "question", code: "DAY", totalRounds: 5, settings: { rounds: 5, timer: 30 } });
    expect(view.daily).toEqual({ day: today, number: 1, saved: false });
    expect(view.players[0].name).toBe("You");

    // Host controls don't apply to a Daily.
    me.send({ type: "settings", settings: { rounds: 5, timer: 0 } });
    for (let i = 0; i < 5; i++) {
      me.send(guessFor(view.question!, 40));
      view = await me.state(phase("reveal"));
      me.send({ type: "next" });
      view = await me.state((r) => r.phase !== "reveal");
    }
    expect(view.phase).toBe("finished");
    expect(view.daily!.saved).toBe(true);
    expect(view.settings).toEqual({ rounds: 5, timer: 30 });

    const results = await getJson<DailyResults>(`/api/ballpark/daily/${today}/results`, guest.cookie);
    expect(results).toMatchObject({ status: "finished", total: view.players[0].score, gameId: view.gameId });
    const [game] = await getJson<{ settings: { mode: string; day: string } }[]>("/api/me/games", guest.cookie);
    expect(game.settings).toMatchObject({ mode: "daily", day: today });
    const again = await connect(`/api/ballpark/daily/${today}/ws`, guest.cookie);
    expect(await again.next((m) => m.type === "error")).toEqual({ type: "error", error: "finished" });
  });

  it("waits for you when you leave, with the question's clock still running", async () => {
    const guest = await newGuest();
    const me = await openDaily(guest.cookie);
    const first = await me.state();
    me.send({ type: "leave" });
    await me.closed;
    const name = `daily:${today}:${guest.id}`;
    await editRoom<{ deadline: number }>("ballpark", name, (r) => (r.deadline = Date.now() - 1000));
    await runDurableObjectAlarm(roomStub("ballpark", name));
    const back = await openDaily(guest.cookie);
    expect(back.id).toBe(me.id);
    const view = await back.state();
    expect(view).toMatchObject({ phase: "reveal", round: 0 });
    expect(view.question!.id).toBe(first.question!.id);
    expect(view.reveal!.results[0]).toMatchObject({ guess: null, points: 0 });
    // It's never deleted while unfinished, however long it waits.
    await editRoom<{ emptySince: number }>("ballpark", name, (r) => (r.emptySince = 0));
    await runDurableObjectAlarm(roomStub("ballpark", name));
    expect(await readRoom("ballpark", name)).not.toBeNull();
  });

  it("starts over if the day's questions changed since the room was set up", async () => {
    const guest = await newGuest();
    const me = await openDaily(guest.cookie);
    const first = await me.state();
    me.send({ type: "leave" });
    await me.closed;
    // A finished game of the day's old questions, saved, whose play has since been deleted.
    const name = `daily:${today}:${guest.id}`;
    await editRoom<{ questionIds: string[]; phase: string; gameId: string }>("ballpark", name, (r) => {
      r.questionIds = [...r.questionIds.slice(1), r.questionIds[0]];
      r.phase = "finished";
      r.gameId = "old";
    });
    const back = await openDaily(guest.cookie);
    const view = await back.state();
    expect(view).toMatchObject({ phase: "question", round: 0, daily: { saved: false } });
    expect(view.question!.id).toBe(first.question!.id);
  });

  it("is only yours", async () => {
    const [mine, theirs] = [await newGuest(), await newGuest()];
    await openDaily(mine.cookie);
    const playing = await env.DB.prepare("SELECT COUNT(*) AS n FROM daily_plays WHERE user_id = ?").bind(mine.id).first<number>("n");
    expect(playing).toBe(1);
    const other = await openDaily(theirs.cookie);
    expect(other.id).not.toBe((await readRoom<{ players: { id: string }[] }>("ballpark", `daily:${today}:${mine.id}`))!.players[0].id);
  });
});
