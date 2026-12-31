// What every game's room does the same way: joining, coming back, names, the host, removing players, the ready check, TVs and
// switching games (room-server.ts, room.ts). Each test runs on every game with rooms. What a game does once it's started is in e2e/.
import { env, runDurableObjectAlarm, runInDurableObject } from "cloudflare:test";
import { describe, expect, test } from "vitest";
import { ROOM_GAMES } from "../src/games/list";
import type { Room } from "./room";
import { roomByCode } from "./room-codes";
import type { RoomPlayer, RoomState } from "./room-server";
import { call, newGuest } from "./test/helpers";
import { connect, join, newRoom, type Client, type Message } from "./test/rooms";

describe.each(ROOM_GAMES.map((g) => g.slug))("%s", (game) => {
  const stub = (code: string) => roomByCode(env, code);

  /** Change what the room has saved: to move a clock on, say. */
  const edit = (code: string, change: (room: RoomState<RoomPlayer>) => void) =>
    runInDurableObject(stub(code), (server) => change((server as unknown as Room).game!.room!));

  const names = (client: Client, ids: string[] = []) => ids.map((id) => client.room!.players.find((p: Message) => p.id === id).name).sort();
  const ready = (client: Client) => client.send({ type: "ready", ready: true });
  /** Has Slice's or Dibs' own 3-2-1, so there isn't one before it. */
  const ownCountdown = game === "slice" || game === "dibs";
  /** Move the 3-2-1 on to its end. */
  const finishCountdown = async (code: string) => {
    if (ownCountdown) return;
    await edit(code, (room) => {
      room.startingAt = Date.now() - 1;
    });
    await runDurableObjectAlarm(stub(code));
  };
  /** Players a game needs: with 2, Hivemind has someone else join (`extra`), who leaves once it's started. */
  const min = game === "hivemind" ? 3 : 2;
  const extra = async (code: string, here: number) => (here < min ? [await join(game, code, "Extra")] : []);
  /** Everyone's ready, and the game starts. */
  const start = async (code: string, ...players: Client[]) => {
    const others = await extra(code, players[0]!.room!.players.length);
    for (const p of [...players, ...others]) ready(p);
    if (!ownCountdown) await expect.poll(() => players[0]!.room?.ready.startsAt).toBeTruthy();
    await finishCountdown(code);
    await expect.poll(() => players[0]!.room?.phase).not.toBe("lobby");
    for (const p of others) p.send({ type: "leave" });
    if (others.length) await expect.poll(() => players[0]!.names()).not.toContain("Extra");
  };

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

  test("a code got ready isn't a room yet, and is the next room's unless someone's taken it", async () => {
    const post = async (path: string) => ((await (await call(path, { method: "POST" })).json()) as { code: string }).code;
    const make = (query: string) => post(`/api/${game}/rooms${query}`);
    const code = await post("/api/rooms/ready");
    expect(code).toMatch(/^[A-Z]{4}$/);
    expect((await stub(code).fetch("https://room/open")).status).toBe(404);
    expect(await make(`?code=${code}`)).toBe(code);
    const ann = await join(game, code, "Ann");
    expect(ann.host()).toBe("Ann");
    // Taken now: a different one, and Ann's room is left alone.
    expect(await make(`?code=${code}`)).not.toBe(code);
    expect(await make("?code=nonsense")).toMatch(/^[A-Z]{4}$/);
    expect(ann.closed).toBeNull();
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

  test("each message is answered, done or refused, after the room it led to", async () => {
    const code = await newRoom(game);
    const ann = await join(game, code, "Ann");
    const bob = await join(game, code, "Bob");
    const answer = (client: Client, seq: number) => client.messages.find((m) => m.type === "done" && m.seq === seq);
    bob.send({ type: "rename", name: "Rob", seq: 1 });
    await expect.poll(() => answer(bob, 1)).toEqual({ type: "done", seq: 1, ok: true });
    const before = bob.messages.slice(0, bob.messages.indexOf(answer(bob, 1)!));
    expect(before.filter((m) => m.type === "state").at(-1)!.room.players[1].name).toBe("Rob");
    expect(answer(ann, 1)).toBeUndefined();
    // Taken, and not the host.
    bob.send({ type: "rename", name: "ann", seq: 2 });
    bob.send({ type: "kick", playerId: ann.you, seq: 3 });
    await expect.poll(() => answer(bob, 3)).toEqual({ type: "done", seq: 3, ok: false });
    expect(answer(bob, 2)).toEqual({ type: "done", seq: 2, ok: false });
  });

  test("everyone's told before the room is saved, which would hold the message back", async () => {
    const code = await newRoom(game);
    const ann = await join(game, code, "Ann");
    const bob = await join(game, code, "Bob");
    const order: string[] = [];
    await runInDurableObject(stub(code), (server, { storage }) => {
      const room = (server as unknown as Room).game as unknown as { tell: (ws: WebSocket, message: { type: string }) => void };
      const [tell, put] = [room.tell.bind(room), storage.put.bind(storage) as (...args: unknown[]) => Promise<void>];
      room.tell = (ws, message) => {
        order.push(message.type);
        tell(ws, message);
      };
      storage.put = ((...args: unknown[]) => {
        order.push(`save ${String(args[0])}`);
        return put(...args);
      }) as typeof storage.put;
    });
    ann.send({ type: "rename", name: "Anna", seq: 1 });
    await expect.poll(() => bob.names()).toEqual(["Anna", "Bob"]);
    await expect.poll(() => order).toEqual(["state", "state", "done", "save room"]);
  });

  /** The games whose finished games are saved: how to be at the very end of one, and what ends it. */
  const nearlyOver = (
    {
      ballpark: (room) => {
        room.phase = "reveal";
        room.round = room.questionIds.length - 1;
        room.standings = true;
        room.history = [{ questionId: "x", prompt: "How many?", unit: "", answer: 1, results: [] }];
      },
      slice: (room) => {
        room.phase = "turns";
        room.startsAt = null;
        room.round = room.categoryIds.length - 1;
        room.foundBy = room.foundBy.map(() => room.players[0].id);
        room.lives = Object.fromEntries(room.players.map((p: Message) => [p.id, 0]));
        room.deadline = Date.now() - 1;
      },
      dibs: (room) => (room.deadline = Date.now() - 1),
      offside: (room) => Object.assign(room, { phase: "reveal", index: room.questions.length - 1 }),
      wildcard: (room) => Object.assign(room, { phase: "reveal", index: room.categories.length - 1 }),
      "her-name": (room) => Object.assign(room, { phase: "reveal", index: room.categories.length - 1 }),
    } as Record<string, (room: Message) => void>
  )[game as string];

  test.skipIf(!nearlyOver)("the end of a game shows without waiting for the database, then has its saved id", async () => {
    const code = await newRoom(game);
    const ann = await join(game, code, "Ann", (await newGuest()).cookie);
    const bob = await join(game, code, "Bob", (await newGuest()).cookie);
    await start(code, ann, bob);
    // A database that takes as long as we like.
    const database = { answers: false, saves: 0 };
    await runInDurableObject(stub(code), (server) => {
      const room = (server as unknown as Room).game as unknown as { env: { DB: D1Database } };
      const db = room.env.DB;
      const slow = {
        prepare: (sql: string) => db.prepare(sql),
        batch: (all: D1PreparedStatement[]) => db.batch(all),
        withSession: (from: string) => {
          const session = db.withSession(from);
          return {
            prepare: (sql: string) => session.prepare(sql),
            getBookmark: () => session.getBookmark(),
            batch: async (all: D1PreparedStatement[]) => {
              database.saves++;
              while (!database.answers) await scheduler.wait(5);
              return session.batch(all);
            },
          };
        },
      };
      room.env = { ...room.env, DB: slow as unknown as D1Database };
    });
    await edit(code, nearlyOver!);
    if (game === "slice" || game === "dibs") await runDurableObjectAlarm(stub(code));
    else ann.send({ type: "next" });
    const over = { ballpark: "finished", slice: "reveal" }[game as string] ?? "over";
    await expect.poll(() => bob.room!.phase).toBe(over);
    await expect.poll(() => database.saves).toBe(1);
    // The room carries on meanwhile, and doesn't save it twice.
    if (game === "slice") {
      ann.send({ type: "next" });
      await expect.poll(() => bob.room!.phase).toBe("finished");
    }
    ready(bob);
    await expect.poll(() => names(ann, ann.room?.ready?.ready)).toEqual(["Bob"]);
    expect(ann.room!.gameId).toBeNull();
    database.answers = true;
    await expect.poll(() => ann.room!.gameId).toMatch(/^g_/);
    expect(ann.messages.some((m) => m.type === "saved")).toBe(true);
    expect(database.saves).toBe(1);
  });

  /** The games whose answers and standings are two screens: how to be at the end of the first round. */
  const roundOver = (
    {
      ballpark: (room) => {
        room.history = [{ questionId: "x", prompt: "How many?", unit: "", answer: 1, results: [] }];
      },
      slice: (room) => Object.assign(room, { startsAt: null, deadline: null }),
      offside: () => {},
    } as Record<string, (room: Message) => void>
  )[game as string];

  test.skipIf(!roundOver)("the host takes everyone from a round's answers to the standings, then on", async () => {
    const code = await newRoom(game);
    const ann = await join(game, code, "Ann");
    const bob = await join(game, code, "Bob");
    await start(code, ann, bob);
    await edit(code, (room) => {
      room.phase = "reveal";
      roundOver!(room);
    });
    ann.send({ type: "next" });
    for (const client of [ann, bob]) await expect.poll(() => client.room!.standings).toBe("on");
    expect(bob.room!.phase).toBe("reveal");
    ann.send({ type: "next" });
    await expect.poll(() => bob.room!.phase).not.toBe("reveal");
    expect(bob.room!.standings).toBeNull();
  });

  test.skipIf(!roundOver)("after the last round, the final scores are the only standings", async () => {
    const code = await newRoom(game);
    const ann = await join(game, code, "Ann");
    const bob = await join(game, code, "Bob");
    await start(code, ann, bob);
    await edit(code, (room) => {
      room.phase = "reveal";
      roundOver!(room);
      // (Slice and Ballpark call it a round, Offside an index.)
      const game = room as Message;
      if ("round" in game) game.round = (game.questionIds ?? game.categoryIds).length - 1;
      else game.index = game.questions.length - 1;
    });
    ann.send({ type: "next" });
    await expect.poll(() => bob.room!.phase).toBe(game === "offside" ? "over" : "finished");
    expect(bob.room!.standings).toBeNull();
  });

  test.skipIf(!roundOver)("a TV has the standings, so phones skip them, until it goes", async () => {
    const code = await newRoom(game);
    const ann = await join(game, code, "Ann");
    const bob = await join(game, code, "Bob");
    await start(code, ann, bob);
    await edit(code, (room) => {
      room.phase = "reveal";
      roundOver!(room);
    });
    const tv = await connect(game, code, { screen: "1" });
    await expect.poll(() => bob.room!.screens).toBe(1);
    expect(bob.room!.standings).toBeNull();
    tv.close();
    await expect.poll(() => bob.room!.screens).toBe(0);
    expect(bob.room!.standings).toBe("next");
    await connect(game, code, { screen: "1" });
    await expect.poll(() => bob.room!.standings).toBeNull();
    ann.send({ type: "next" });
    await expect.poll(() => bob.room!.phase).not.toBe("reveal");
  });

  test("a full room turns people away", async () => {
    const code = await newRoom(game);
    const max = 8;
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

  test.skipIf(game !== "hivemind")("mid-game, a dropped host's controls are handed over after 20 seconds", async () => {
    const code = await newRoom(game);
    const ann = await join(game, code, "Ann");
    const bob = await join(game, code, "Bob");
    await start(code, ann, bob);
    ann.close();
    await expect.poll(() => bob.room!.players.find((p: Message) => p.name === "Ann")?.connected).toBe(false);
    for (const [away, host] of [
      [15_000, "Ann"],
      [21_000, "Bob"],
    ] as const) {
      await edit(code, (room) => {
        room.players[0]!.awayAt = Date.now() - away;
      });
      await runDurableObjectAlarm(stub(code));
      await expect.poll(() => bob.host()).toBe(host);
    }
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
    expect((await stub(code).fetch("https://room/open")).status).toBe(200);
    tv.close();
    await expect
      .poll(async () => {
        await longAgo().catch(() => {});
        await runDurableObjectAlarm(stub(code));
        return (await stub(code).fetch("https://room/open")).status;
      })
      .toBe(404);
  });

  const other = game === "slice" ? "dibs" : "slice";

  test("the host switches games: the same room, with everyone still in it", async () => {
    const code = await newRoom(game);
    const tv = await connect(game, code, { screen: "1" });
    const ann = await join(game, code, "Ann");
    const bob = await join(game, code, "Bob");
    bob.send({ type: "switchGame", game: other }); // (Only the host can.)
    bob.send({ type: "ready", ready: true });
    await expect.poll(() => names(ann, ann.room?.ready.ready)).toEqual(["Bob"]);
    const colors = ann.room!.players.map((p: Message) => p.color);

    ann.send({ type: "switchGame", game: other });
    const moved = { type: "moved", game: other, code, by: "Ann" };
    for (const client of [ann, bob, tv]) {
      await expect.poll(() => client.messages.at(-1)).toEqual(moved);
      await expect.poll(() => client.closed?.code).toBe(4003);
    }
    expect(await (await call(`/api/rooms/${code}`)).json()).toEqual({ game: other, code });

    // Everyone's who they were, whoever gets there first, and nobody's ready for the new game yet.
    const bobThere = await connect(other, code, { name: "Bob", token: bob.token });
    const annThere = await connect(other, code, { name: "Ann", token: ann.token });
    expect([annThere.you, bobThere.you]).toEqual([ann.you, bob.you]);
    expect(annThere.names()).toEqual(["Ann", "Bob"]);
    expect(annThere.host()).toBe("Ann");
    expect(annThere.room!.players.map((p: Message) => p.color)).toEqual(colors);
    expect(annThere.room).toMatchObject({ phase: "lobby", ready: { ready: [], startsAt: null } });

    // Anyone on the old game's page is sent to the new one's.
    const late = await connect(game, code, { name: "Cy" });
    expect(late.messages[0]).toEqual(moved);
    // (Slice and Dibs have a 3-2-1 of their own, so they start at once.)
    for (const there of [annThere, bobThere]) ready(there);
    await expect.poll(() => bobThere.room?.phase).not.toBe("lobby");
  });

  test("switching away and back keeps the room, after a game too", async () => {
    const code = await newRoom(game);
    let ann = await join(game, code, "Ann");
    let bob = await join(game, code, "Bob");
    await start(code, ann, bob);
    await edit(code, (room) => {
      room.phase = game === "slice" || game === "ballpark" ? "finished" : "over";
      room.players[0]!.score = 7;
    });
    ann.send({ type: "lobby" });
    await expect.poll(() => ann.room?.phase).toBe("lobby");
    for (const to of [other, game]) {
      ann.send({ type: "switchGame", game: to });
      await expect.poll(() => bob.closed?.code).toBe(4003);
      const { token: annToken } = ann;
      ann = await connect(to, code, { name: "Ann", token: annToken });
      bob = await connect(to, code, { name: "Bob", token: bob.token });
      expect(ann.names()).toEqual(["Ann", "Bob"]);
      expect(ann.host()).toBe("Ann");
      expect(ann.room!.players.every((p: Message) => !p.score)).toBe(true);
    }
    await start(code, ann, bob);
  });

  test("a switched room is the same after it's slept", async () => {
    const code = await newRoom(game);
    const ann = await join(game, code, "Ann");
    ann.send({ type: "switchGame", game: other });
    await expect.poll(() => ann.closed?.code).toBe(4003);
    // What a room waking up reads.
    await expect
      .poll(() => runInDurableObject(stub(code), (_, { storage }) => storage.get<RoomState<RoomPlayer>>("room")))
      .toMatchObject({ game: other, code, players: [{ name: "Ann", token: ann.token }] });
  });

  test("a full room can switch to any game, everyone in their own colour", async () => {
    const code = await newRoom(game);
    const ann = await join(game, code, "Ann");
    for (let i = 2; i <= 8; i++) await join(game, code, `P${i}`);
    const other = game === "betcha" ? "slice" : "betcha";
    ann.send({ type: "switchGame", game: other });
    await expect.poll(() => ann.messages.at(-1)).toMatchObject({ type: "moved", game: other });
    const there = await connect(other, code, { name: "Ann", token: ann.token });
    expect(there.names()).toHaveLength(8);
    expect(new Set(there.room!.players.map((p: Message) => p.color)).size).toBe(8);
  });

  test.runIf(game === "betcha")("a 5th player joining makes Betcha two each a round, with a category for each face-off", async () => {
    const code = await newRoom(game);
    const four = [];
    for (const name of ["Ann", "Bob", "Cy", "Di"]) four.push(await join(game, code, name));
    four[0]!.send({ type: "settings", settings: { rounds: 3 } });
    await start(code, ...four);
    expect(four[0]!.room!.faceoff.count).toBe(18);
    const eve = await join(game, code, "Eve");
    // This round's 6 and one more, then 5 a round: fewer than there were.
    expect(eve.room!.faceoff.count).toBe(17);
    expect(eve.room!.schedule.filter((f: Message) => f.a === eve.you || f.b === eve.you)).toHaveLength(6);
    await edit(code, (room) => {
      const { categories } = room as unknown as { categories: string[] };
      expect(new Set(categories).size).toBe(17);
      expect(categories).toHaveLength(17);
    });
  });

  test("starting, then leaving mid-game, keeps your spot for when you come back", async () => {
    const code = await newRoom(game);
    const ann = await join(game, code, "Ann");
    const bob = await join(game, code, "Bob");
    const cy = await join(game, code, "Cy");
    await start(code, ann, bob, cy);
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
    await start(code, ann, bob, shy);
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

  test("a game starts once everyone's said they're ready, host or not", async () => {
    const code = await newRoom(game);
    const ann = await join(game, code, "Ann");
    const bob = await join(game, code, "Bob");
    const cy = await join(game, code, "Cy");
    ready(ann);
    ready(bob);
    await expect.poll(() => names(cy, cy.room?.ready.ready)).toEqual(["Ann", "Bob"]);
    expect(names(cy, cy.room!.ready.waiting)).toEqual(["Cy"]);
    // Bob changes his mind, then Cy's ready: still waiting for Bob.
    bob.send({ type: "ready", ready: false });
    ready(cy);
    await expect.poll(() => names(ann, ann.room?.ready.waiting)).toEqual(["Bob"]);
    expect(ann.room).toMatchObject({ phase: "lobby", ready: { startsAt: null } });
    await start(code, bob);
    expect(bob.room!.ready).toBeNull();
  });

  test("the same goes for playing again, and changing the settings goes back to the lobby", async () => {
    const code = await newRoom(game);
    const ann = await join(game, code, "Ann");
    const bob = await join(game, code, "Bob");
    const over = game === "slice" || game === "ballpark" ? "finished" : "over";
    await edit(code, (room) => {
      room.phase = over;
    });
    ready(bob);
    await expect.poll(() => names(ann, ann.room?.ready.waiting)).toEqual(["Ann"]);
    expect(ann.room!.phase).toBe(over);
    bob.send({ type: "lobby" }); // (Only the host can.)
    ann.send({ type: "lobby" });
    await expect.poll(() => ann.room?.phase).toBe("lobby");
    // Bob was ready for the same game again, not a changed one.
    expect(names(ann, ann.room!.ready.waiting)).toEqual(["Ann", "Bob"]);
    await edit(code, (room) => {
      room.phase = over;
    });
    for (const p of await extra(code, 2)) ready(p);
    ready(ann);
    ready(bob);
    if (!ownCountdown) await expect.poll(() => ann.room?.ready?.startsAt).toBeTruthy();
    await finishCountdown(code);
    await expect.poll(() => ["lobby", over].includes(ann.room?.phase)).toBe(false);
  });

  test("changed settings need everyone to be ready again", async () => {
    const code = await newRoom(game);
    const ann = await join(game, code, "Ann");
    const bob = await join(game, code, "Bob");
    ready(bob);
    await expect.poll(() => names(ann, ann.room?.ready.ready)).toEqual(["Bob"]);
    const change = {
      slice: { lives: 1 },
      ballpark: { rounds: 5 },
      dibs: { size: 6 },
      betcha: { rounds: 2 },
      hivemind: { rounds: 5 },
      wildcard: { rounds: 10 },
      "her-name": { rounds: 10 },
      offside: { questions: 3 },
    }[game as string];
    ann.send({ type: "settings", settings: change });
    await expect.poll(() => names(ann, ann.room?.ready.ready)).toEqual([]);
    // Tapping the one that's already picked changes nothing.
    ready(bob);
    await expect.poll(() => names(ann, ann.room?.ready.ready)).toEqual(["Bob"]);
    ann.send({ type: "settings", settings: change });
    ann.send({ type: "rename", name: "Anna" });
    await expect.poll(() => bob.names()).toEqual(["Anna", "Bob"]);
    expect(names(bob, bob.room!.ready.ready)).toEqual(["Bob"]);
  });

  test.skipIf(ownCountdown)("someone joining stops the 3-2-1 until they're ready too", async () => {
    const code = await newRoom(game);
    const ann = await join(game, code, "Ann");
    const bob = await join(game, code, "Bob");
    for (const p of await extra(code, 2)) ready(p);
    ready(ann);
    ready(bob);
    await expect.poll(() => ann.room?.ready.startsAt).toBeTruthy();
    await join(game, code, "Cy");
    await expect.poll(() => ann.room?.ready.startsAt).toBeNull();
    expect(names(ann, ann.room!.ready.waiting)).toEqual(["Cy"]);
  });

  test("someone who's dropped out is only waited for a moment", async () => {
    const code = await newRoom(game);
    const ann = await join(game, code, "Ann");
    const bob = await join(game, code, "Bob");
    const cy = await join(game, code, "Cy");
    ready(ann);
    ready(bob);
    for (const p of await extra(code, 2)) ready(p);
    cy.close();
    const cyHere = () => ann.room?.players.find((p: Message) => p.name === "Cy")?.connected;
    await expect.poll(cyHere).toBe(false);
    expect(names(ann, ann.room!.ready.waiting)).toEqual(["Cy"]);
    await edit(code, (room) => {
      room.players[2]!.awayAt = Date.now() - 6000;
    });
    await runDurableObjectAlarm(stub(code));
    if (!ownCountdown) await expect.poll(() => ann.room?.ready?.startsAt).toBeTruthy();
    await finishCountdown(code);
    await expect.poll(() => ann.room?.phase).not.toBe("lobby");
  });

  /** The games whose round ends once everyone's answered: how to answer for a player, straight into what's saved. */
  const answerFor = (
    {
      ballpark: (room, id) => (room.guesses[id] = 1),
      offside: (room, id) => (room.picks[id] = "x"),
      wildcard: (room, id) => (room.answers[id] = { animal: 1, name: "Cat", points: 1 }),
      "her-name": (room, id) => (room.answers[id] = { woman: 1, name: "Ada Lovelace", points: 20 }),
      hivemind: (room, id) => room.rounds[0].push({ playerId: id, text: "Cat", bet: 1 }),
    } as Record<string, (room: Message, id: string) => void>
  )[game as string];

  test.skipIf(!answerFor)("a round waits a moment for someone who's dropped out, then ends without them", async () => {
    const code = await newRoom(game);
    const ann = await join(game, code, "Ann");
    const bob = await join(game, code, "Bob");
    await start(code, ann, bob);
    const { phase } = ann.room!;
    await edit(code, (room) => answerFor!(room, ann.you));
    const bobHere = () => ann.room!.players.find((p: Message) => p.name === "Bob").connected;
    // A refresh: he's back in time to answer.
    bob.close();
    await expect.poll(bobHere).toBe(false);
    await runDurableObjectAlarm(stub(code));
    expect(ann.room!.phase).toBe(phase);
    const back = await connect(game, code, { name: "Bob", token: bob.token });
    await expect.poll(bobHere).toBe(true);
    expect(back.room!.phase).toBe(phase);
    // Gone for good.
    back.close();
    await expect.poll(bobHere).toBe(false);
    await edit(code, (room) => {
      room.players[1]!.awayAt = Date.now() - 6000;
    });
    await runDurableObjectAlarm(stub(code));
    await expect.poll(() => ann.room!.phase).toBe("reveal");
  });

  test("nobody can start a game alone", async () => {
    const code = await newRoom(game);
    const ann = await join(game, code, "Ann");
    const bob = await join(game, code, "Bob");
    ready(ann);
    await expect.poll(() => names(ann, ann.room?.ready.ready)).toEqual(["Ann"]);
    bob.send({ type: "leave" });
    await expect.poll(() => ann.names()).toEqual(["Ann"]);
    expect(ann.room).toMatchObject({ phase: "lobby", ready: { ready: [], startsAt: null } });
    // Nor by saying so when you're already alone, in the lobby or after a game.
    const over = game === "slice" || game === "ballpark" ? "finished" : "over";
    for (const phase of [over, "lobby"]) {
      await edit(code, (room) => {
        room.phase = phase;
      });
      const heard = ann.messages.length;
      ready(ann);
      await expect.poll(() => ann.messages.length).toBeGreaterThan(heard);
      expect(ann.room).toMatchObject({ phase, ready: { ready: [], startsAt: null } });
    }
    // With someone else there, it starts.
    const cy = await join(game, code, "Cy");
    await start(code, ann, cy);
  });

  test.skipIf(game !== "hivemind")("two can't start a game that needs three", async () => {
    const code = await newRoom(game);
    const ann = await join(game, code, "Ann");
    const bob = await join(game, code, "Bob");
    ready(ann);
    await expect.poll(() => names(bob, bob.room?.ready.ready)).toEqual(["Ann"]);
    ready(bob);
    await expect.poll(() => names(ann, ann.room?.ready.ready)).toEqual([]);
    expect(ann.room).toMatchObject({ phase: "lobby", ready: { min: 3, startsAt: null } });
    const cy = await join(game, code, "Cy");
    await start(code, ann, bob, cy);
  });

  test("anyone can join mid-game", async () => {
    const code = await newRoom(game);
    const ann = await join(game, code, "Ann");
    const bob = await join(game, code, "Bob");
    await start(code, ann, bob);
    const cy = await join(game, code, "Cy");
    await expect.poll(() => cy.names()).toEqual(["Ann", "Bob", "Cy"]);
    expect(cy.room!.phase).not.toBe("lobby");
    expect(cy.room!.players.find((p: Message) => p.name === "Cy").score).toBe(0);
  });

  test("everyone here has their own colour, however many have come and gone", async () => {
    const code = await newRoom(game);
    const ann = await join(game, code, "Ann");
    const max = 8;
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
