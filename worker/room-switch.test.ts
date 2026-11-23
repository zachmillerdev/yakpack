// Switching a room to another game (room-codes.ts, src/lib/rooms/switch.ts): the host picks a game in the lobby, and
// everyone, phones and TVs, is sent to a room for that game, with the same code if it's free there. With a TV showing
// the room, only to a game with a TV screen (Slice, Ballpark, Dibs).
import { describe, expect, it } from "vitest";
import type { MovedMessage } from "../src/lib/rooms/switch";
import { call, connect, getJson, newGuest } from "./test/helpers";
import { createRoom, editRoom, join, roomStub, type Game, type Player } from "./test/rooms";

interface View {
  phase: string;
  players: { name: string; isHost: boolean }[];
}
type P = Player<View>;

/** A room for `game` with these players (the first is host), each as their own guest. */
async function lobby(game: Game, ...names: string[]): Promise<{ code: string; players: P[] }> {
  const code = await createRoom(game);
  const players: P[] = [];
  for (const name of names) players.push(await join<View>(game, code, name, { cookie: (await newGuest()).cookie }));
  return { code, players };
}

const moved = (p: { next: P["next"] }) => p.next<MovedMessage>((m) => m.type === "moved");

describe("switching a room to another game", () => {
  it("sends everyone, TVs too, to a room for the other game with the same code, where the host is still host", async () => {
    const { code, players } = await lobby("dibs", "Ann", "Bob");
    const tv = await connect(`/api/dibs/rooms/${code}/ws?screen=1`);
    players[0].send({ type: "switchGame", game: "slice" });
    const where = { type: "moved", game: "slice", code, by: "Ann" };
    expect(await moved(players[0])).toEqual(where);
    expect(await moved(players[1])).toEqual(where);
    expect(await moved(tv)).toEqual(where);
    expect((await players[1].closed).code).toBe(4003);

    // Bob gets there first, but Ann's the host.
    const bob = await join<View>("slice", code, "Bob");
    expect((await bob.state()).players).toEqual([expect.objectContaining({ name: "Bob", isHost: true })]);
    const ann = await join<View>("slice", code, "Ann");
    const view = await ann.state((r) => r.players.length === 2);
    expect(view.players.map((p) => [p.name, p.isHost])).toEqual([
      ["Bob", false],
      ["Ann", true],
    ]);

    // Anyone still on the old room's code is sent on too.
    expect(await moved(await connect(`/api/dibs/rooms/${code}/ws?name=Cy`))).toEqual(where);
    expect(await moved(await connect(`/api/dibs/rooms/${code}/ws?screen=1`))).toEqual(where);

    // And back again, still with the same code (the Dibs room it left is free).
    ann.send({ type: "switchGame", game: "dibs" });
    expect(await moved(bob)).toEqual({ type: "moved", game: "dibs", code, by: "Ann" });
    const back = await join<View>("dibs", code, "Ann");
    expect((await back.state()).players).toEqual([expect.objectContaining({ name: "Ann", isHost: true })]);
  });

  it("gets a new code if the other game already has a room with this one", async () => {
    const { code, players } = await lobby("slice", "Ann");
    await createRoomWithCode("dibs", code);
    players[0].send({ type: "switchGame", game: "dibs" });
    const where = await moved(players[0]);
    expect(where).toMatchObject({ game: "dibs", by: "Ann" });
    expect(where.code).not.toBe(code);
    expect(where.code).toMatch(/^[A-Z]{4}$/);
  });

  it("is only for the host, in the lobby, and to another game it can switch to", async () => {
    const { players } = await lobby("slice", "Ann", "Bob");
    players[1].send({ type: "switchGame", game: "dibs" });
    players[0].send({ type: "switchGame", game: "slice" });
    players[0].send({ type: "switchGame", game: "ballpark" });
    // Mid-game: no.
    players[0].send({ type: "start" });
    await players[0].state((r) => r.phase === "turns");
    players[0].send({ type: "switchGame", game: "dibs" });
    // Nothing moved: the next thing anyone hears is the room carrying on.
    players[0].send({ type: "skip" });
    await players[1].state((r) => r.phase === "turns");
    expect(players[1].messages.some((m) => (m as { type: string }).type === "moved")).toBe(false);
  });

  it("isn't possible in Dibs mid-round or at the end of one", async () => {
    const { code, players } = await lobby("dibs", "Ann");
    players[0].send({ type: "start" });
    await players[0].state((r) => r.phase === "playing");
    players[0].send({ type: "switchGame", game: "slice" });
    await editRoom<{ phase: string }>("dibs", code, (r) => (r.phase = "over"));
    players[0].send({ type: "switchGame", game: "slice" });
    // Back to the lobby ("Change settings"): now it can.
    players[0].send({ type: "lobby" });
    await players[0].state((r) => r.phase === "lobby");
    players[0].send({ type: "switchGame", game: "slice" });
    expect(await moved(players[0])).toMatchObject({ game: "slice", code });
    expect(players[0].messages.filter((m) => (m as { type: string }).type === "moved")).toHaveLength(1);
  });
});

describe("switching between every game with rooms", () => {
  it("goes from Ballpark to Offside to Slice, with the same code and host all the way", async () => {
    const { code, players } = await lobby("ballpark", "Ann", "Bob");
    players[0].send({ type: "switchGame", game: "offside" });
    expect(await moved(players[1])).toEqual({ type: "moved", game: "offside", code, by: "Ann" });
    // Bob first again, but Ann's the host.
    const bob = await join<View>("offside", code, "Bob");
    const ann = await join<View>("offside", code, "Ann");
    const view = await ann.state((r) => r.players.length === 2);
    expect(view.players.map((p) => [p.name, p.isHost])).toEqual([
      ["Bob", false],
      ["Ann", true],
    ]);
    // Bob can't switch; Ann can.
    bob.send({ type: "switchGame", game: "dibs" });
    ann.send({ type: "switchGame", game: "slice" });
    expect(await moved(bob)).toEqual({ type: "moved", game: "slice", code, by: "Ann" });
    expect(bob.messages.filter((m) => (m as { type: string }).type === "moved")).toHaveLength(1);
    // Late to the old rooms: sent on.
    expect(await moved(await connect(`/api/ballpark/rooms/${code}/ws?name=Cy`))).toMatchObject({ game: "offside", code });
    expect(await moved(await connect(`/api/offside/rooms/${code}/ws?name=Cy`))).toMatchObject({ game: "slice", code });
  });

  it("isn't possible in Ballpark or Offside mid-game", async () => {
    for (const game of ["ballpark", "offside"] as const) {
      const { players } = await lobby(game, "Ann");
      players[0].send({ type: "start" });
      await players[0].state((r) => r.phase !== "lobby");
      players[0].send({ type: "switchGame", game: "slice" });
      // Nothing moved: the room carries on.
      players[0].send({ type: "settings", settings: {} });
      await new Promise((r) => setTimeout(r, 50));
      expect(players[0].messages.some((m) => (m as { type: string }).type === "moved")).toBe(false);
    }
  });

  it("with a TV showing the room, only goes to a game with a TV screen", async () => {
    const { code, players } = await lobby("slice", "Ann");
    const tv = await connect(`/api/slice/rooms/${code}/ws?screen=1`);
    await players[0].state((r) => (r as unknown as { screens: number }).screens === 1);
    players[0].send({ type: "switchGame", game: "offside" });
    players[0].send({ type: "switchGame", game: "ballpark" });
    const where = await moved(tv);
    expect(where).toEqual({ type: "moved", game: "ballpark", code, by: "Ann" });
    expect(await moved(players[0])).toEqual(where);
    expect(players[0].messages.filter((m) => (m as { type: string }).type === "moved")).toEqual([where]);

    // Once the TV's gone, any game.
    const ann = await join<View>("ballpark", code, "Ann");
    await ann.state();
    ann.send({ type: "switchGame", game: "offside" });
    expect(await moved(ann)).toMatchObject({ game: "offside", code });
  });
});

/** Take a code in a game's rooms (as if someone had made a room there with it). */
async function createRoomWithCode(game: Game, code: string): Promise<void> {
  const res = await roomStub(game, code).fetch(`https://room/init?code=${code}`, { method: "POST" });
  expect(res.ok).toBe(true);
}

describe("looking up a room by its code (for /tv)", () => {
  it("says which game's room a code is, and nothing for a code that isn't one (or a room that's moved on)", async () => {
    for (const game of ["slice", "ballpark", "dibs", "offside"] as const) {
      const code = await createRoom(game);
      expect(await getJson(`/api/rooms/${code.toLowerCase()}`)).toEqual({ game });
    }
    const code = await createRoom("dibs");
    await editRoom<{ movedTo: MovedMessage | null }>(
      "dibs",
      code,
      (r) => (r.movedTo = { type: "moved", game: "offside", code, by: "Ann" }),
    );
    expect((await call(`/api/rooms/${code}`)).status).toBe(404);
    expect((await call("/api/rooms/ZZZZ")).status).toBe(404);
    expect((await call("/api/rooms/NOPE1")).status).toBe(404);
  });
});
