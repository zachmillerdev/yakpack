// What every game's room does the same way: joining, coming back, names, the host, removing players, TVs and switching
// games (room-server.ts). Each test runs on every game with rooms. What a game does once it's started is in e2e/.
import { env, runDurableObjectAlarm, runInDurableObject } from "cloudflare:test";
import { afterEach, describe, expect, test } from "vitest";
import { ROOM_GAMES } from "../src/games/list";
import { switchRooms } from "./room-codes";
import type { RoomPlayer, RoomState } from "./room-server";
import { call, newGuest } from "./test/helpers";

type Message = Record<string, any>;

/** A connection to a room: the messages it's had, and a way to wait for one. */
class Client {
  messages: Message[] = [];
  closed: { code: number; reason: string } | null = null;
  constructor(private ws: WebSocket) {
    ws.addEventListener("message", (e) => {
      if (typeof e.data === "string" && e.data !== "pong") this.messages.push(JSON.parse(e.data) as Message);
    });
    ws.addEventListener("close", (e) => {
      this.closed = { code: e.code, reason: e.reason };
    });
    ws.accept();
  }
  send(message: Message) {
    this.ws.send(JSON.stringify(message));
  }
  close() {
    this.ws.close(1000, "bye");
  }
  private get state(): Message | undefined {
    return this.messages.filter((m) => m.type === "state").at(-1);
  }
  /** The room as this connection last heard it. */
  get room(): Message | undefined {
    return this.state?.room;
  }
  get you(): string {
    return this.state?.you;
  }
  get token(): string {
    return this.messages.find((m) => m.type === "welcome")!.token;
  }
  names(): string[] {
    return this.room?.players.map((p: Message) => p.name) ?? [];
  }
  host(): string | undefined {
    return this.room?.players.find((p: Message) => p.isHost)?.name;
  }
}

const open: Client[] = [];
afterEach(() => {
  for (const c of open.splice(0)) if (!c.closed) c.close();
});

async function connect(game: string, code: string, query: Record<string, string>, cookie?: string): Promise<Client> {
  const res = await call(`/api/${game}/rooms/${code}/ws?${new URLSearchParams(query)}`, { cookie, headers: { upgrade: "websocket" } });
  expect(res.status).toBe(101);
  const client = new Client(res.webSocket!);
  open.push(client);
  await expect.poll(() => client.messages.length > 0).toBe(true);
  return client;
}

async function newRoom(game: string): Promise<string> {
  const res = await call(`/api/${game}/rooms`, { method: "POST" });
  return ((await res.json()) as { code: string }).code;
}

const join = (game: string, code: string, name: string, cookie?: string) => connect(game, code, { name }, cookie);

describe.each(ROOM_GAMES.map((g) => g.slug))("%s", (game) => {
  const stub = (code: string) => {
    const rooms = switchRooms(env, game);
    return rooms.get(rooms.idFromName(code));
  };

  /** Change what the room has saved: to move a clock on, say. */
  const edit = (code: string, change: (room: RoomState<RoomPlayer>) => void) =>
    runInDurableObject(stub(code), (server: unknown) => change((server as { room: RoomState<RoomPlayer> }).room));

  test("the first to join is the host, and everyone sees everyone", async () => {
    const code = await newRoom(game);
    const ann = await join(game, code, "Ann");
    const bob = await join(game, code, "Bob");
    await expect.poll(() => ann.names()).toEqual(["Ann", "Bob"]);
    expect(bob.host()).toBe("Ann");
    expect(ann.you).not.toBe(bob.you);
    const colors = bob.room!.players.map((p: Message) => p.color);
    expect(new Set(colors).size).toBe(2);
  });

  test("a code with no room says so", async () => {
    const lost = await join(game, "ZZZZ", "Ann");
    expect(lost.messages[0]).toMatchObject({ type: "error", error: "no_room" });
  });

  test("no name, or one that's taken, gets a default one", async () => {
    const code = await newRoom(game);
    const ann = await join(game, code, "Ann");
    await join(game, code, "");
    await join(game, code, "ann");
    await expect.poll(() => ann.names().length).toBe(3);
    expect(new Set(ann.names().map((n) => n.toLowerCase())).size).toBe(3);
  });

  test("a full room turns people away", async () => {
    const code = await newRoom(game);
    const max = game === "betcha" ? 4 : 8;
    for (let i = 0; i < max; i++) await join(game, code, `P${i}`);
    const late = await join(game, code, "Late");
    expect(late.messages[0]).toMatchObject({ type: "error", error: "room_full" });
  });

  test("coming back with the token, or as the same guest, gets your spot back", async () => {
    const code = await newRoom(game);
    const guest = await newGuest();
    const ann = await join(game, code, "Ann", guest.cookie);
    const id = ann.you;
    const again = await connect(game, code, { name: "Ann", token: ann.token });
    expect(again.you).toBe(id);
    await expect.poll(() => ann.closed?.code).toBe(4001);
    const tab = await join(game, code, "Ann", guest.cookie);
    expect(tab.you).toBe(id);
    expect(tab.names()).toEqual(["Ann"]);
  });

  test("a dropped player keeps their spot, and the host keeps the controls for a minute", async () => {
    const code = await newRoom(game);
    const ann = await join(game, code, "Ann");
    const bob = await join(game, code, "Bob");
    ann.close();
    await expect.poll(() => bob.room!.players.find((p: Message) => p.name === "Ann")?.connected).toBe(false);
    expect(bob.host()).toBe("Ann");
    // A minute on, whoever's been here longest has them.
    await edit(code, (room) => {
      room.players[0]!.awayAt = Date.now() - 61_000;
    });
    await runDurableObjectAlarm(stub(code));
    await expect.poll(() => bob.host()).toBe("Bob");
    const back = await connect(game, code, { name: "Ann", token: ann.token });
    expect(back.host()).toBe("Ann");
  });

  test("a dropped player's name alone gets their spot only once they've been gone a while", async () => {
    const code = await newRoom(game);
    const ann = await join(game, code, "Ann");
    const bob = await join(game, code, "Bob");
    ann.close();
    await expect.poll(() => bob.room!.players.find((p: Message) => p.name === "Ann")?.connected).toBe(false);
    expect((await join(game, code, "Ann")).you).not.toBe(ann.you);
    await edit(code, (room) => {
      room.players[0]!.awayAt = Date.now() - 31_000;
    });
    expect((await join(game, code, "Ann")).you).toBe(ann.you);
  });

  test("leaving the lobby frees your spot and passes on the controls", async () => {
    const code = await newRoom(game);
    const ann = await join(game, code, "Ann");
    const bob = await join(game, code, "Bob");
    await join(game, code, "Cy");
    ann.send({ type: "leave" });
    await expect.poll(() => bob.names()).toEqual(["Bob", "Cy"]);
    expect(bob.host()).toBe("Bob");
  });

  test("only the host can remove someone", async () => {
    const code = await newRoom(game);
    const ann = await join(game, code, "Ann");
    const bob = await join(game, code, "Bob");
    bob.send({ type: "kick", playerId: ann.you });
    bob.send({ type: "rename", name: "Bo" }); // (Answered after the kick, so the kick has been handled.)
    await expect.poll(() => ann.names()).toEqual(["Ann", "Bo"]);
    ann.send({ type: "kick", playerId: bob.you });
    await expect.poll(() => ann.names()).toEqual(["Ann"]);
    expect(bob.messages.at(-1)).toMatchObject({ type: "error", error: "kicked" });
    await expect.poll(() => bob.closed?.code).toBe(4002);
  });

  test("renaming: not to a name that's taken", async () => {
    const code = await newRoom(game);
    const ann = await join(game, code, "Ann");
    const bob = await join(game, code, "Bob");
    bob.send({ type: "rename", name: "ANN" });
    bob.send({ type: "rename", name: "Bea" });
    await expect.poll(() => ann.names()).toEqual(["Ann", "Bea"]);
  });

  test("a TV sees the room without being in it, until the host drops it", async () => {
    const code = await newRoom(game);
    const tv = await connect(game, code, { screen: "1" });
    const ann = await join(game, code, "Ann");
    await expect.poll(() => tv.names()).toEqual(["Ann"]);
    expect(tv.you).toBe("");
    expect(ann.room!.screens).toBe(1);
    ann.send({ type: "dropScreens" });
    await expect.poll(() => tv.closed?.code).toBe(4002);
  });

  test("a room nobody's in is deleted, but not while a TV shows it", async () => {
    const code = await newRoom(game);
    const longAgo = () =>
      edit(code, (room) => {
        room.emptySince = Date.now() - 31 * 60_000;
      });
    const tv = await connect(game, code, { screen: "1" });
    await longAgo();
    await runDurableObjectAlarm(stub(code));
    expect((await stub(code).fetch("https://room/open")).status).toBe(204);
    tv.close();
    await expect
      .poll(async () => {
        await longAgo().catch(() => {});
        await runDurableObjectAlarm(stub(code));
        return (await stub(code).fetch("https://room/open")).status;
      })
      .toBe(404);
  });

  test("the host moves everyone to another game, and stays the host there", async () => {
    const to = game === "slice" ? "dibs" : "slice";
    const code = await newRoom(game);
    const ann = await join(game, code, "Ann");
    const bob = await join(game, code, "Bob");
    ann.send({ type: "switchGame", game: to });
    await expect.poll(() => bob.messages.at(-1)).toMatchObject({ type: "moved", game: to, by: "Ann" });
    const { code: next } = bob.messages.at(-1)!;
    const bobThere = await join(to, next, "Bob");
    await join(to, next, "Ann");
    await expect.poll(() => bobThere.host()).toBe("Ann");
    // Anyone late is sent there too.
    const late = await join(game, code, "Cy");
    expect(late.messages[0]).toMatchObject({ type: "moved", game: to });
  });

  test("starting, then leaving mid-game, keeps your spot for when you come back", async () => {
    const code = await newRoom(game);
    const ann = await join(game, code, "Ann");
    const bob = await join(game, code, "Bob");
    const cy = await join(game, code, "Cy");
    ann.send({ type: "start" });
    await expect.poll(() => bob.room?.phase).not.toBe("lobby");
    const { you, token } = cy;
    cy.send({ type: "leave" });
    await expect.poll(() => bob.room!.players.find((p: Message) => p.name === "Cy")?.connected ?? false).toBe(false);
    const back = await connect(game, code, { name: "Cy", token });
    expect(back.you).toBe(you);
    expect(back.room!.players.find((p: Message) => p.name === "Cy").connected).toBe(true);
  });

  test("leaving mid-game with a default name, then joining again, gives your spot back", async () => {
    const code = await newRoom(game);
    const { cookie } = await newGuest();
    const ann = await join(game, code, "Ann");
    const bob = await join(game, code, "Bob");
    let shy = await join(game, code, "", cookie);
    const { you } = shy;
    const name = () => ann.room!.players.find((p: Message) => p.id === you)?.name;
    await expect.poll(name).toMatch(/ Yak$/);
    const given = name();
    ann.send({ type: "start" });
    await expect.poll(() => bob.room?.phase).not.toBe("lobby");
    // Still without a name, then with one that's taken, then with their own.
    for (const [typed, becomes] of [
      ["", given],
      ["Bob", given],
      ["Cy", "Cy"],
    ]) {
      shy.send({ type: "leave" });
      await expect.poll(() => ann.room!.players.find((p: Message) => p.id === you)?.connected ?? false).toBe(false);
      shy = await join(game, code, typed!, cookie);
      expect(shy.you).toBe(you);
      await expect.poll(name).toBe(becomes);
    }
    // Someone else can't have it that way.
    expect((await join(game, code, "Di", (await newGuest()).cookie)).you).not.toBe(you);
  });

  test("anyone can join mid-game", async () => {
    const code = await newRoom(game);
    const ann = await join(game, code, "Ann");
    await join(game, code, "Bob");
    ann.send({ type: "start" });
    await expect.poll(() => ann.room?.phase).not.toBe("lobby");
    const cy = await join(game, code, "Cy");
    await expect.poll(() => cy.names()).toEqual(["Ann", "Bob", "Cy"]);
    expect(cy.room!.phase).not.toBe("lobby");
    expect(cy.room!.players.find((p: Message) => p.name === "Cy").score).toBe(0);
  });

  test("everyone here has their own colour, however many have come and gone", async () => {
    const code = await newRoom(game);
    const ann = await join(game, code, "Ann");
    const max = game === "betcha" ? 4 : 8;
    // Everyone else has left mid-game, so their spots are kept, colours and all.
    await edit(code, (room) => {
      for (let color = 1; color < max; color++)
        room.players.push({
          ...room.players[0]!,
          id: `p${color}`,
          name: `P${color}`,
          token: `t${color}`,
          color,
          left: true,
          connected: false,
        });
    });
    const bob = await join(game, code, "Bob");
    const color = (name: string) => bob.room!.players.find((p: Message) => p.name === name).color;
    expect(ann.names()).toContain("Bob");
    expect(color("Bob")).not.toBe(color("Ann"));
  });
});
