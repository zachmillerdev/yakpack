// Friends (friends.ts): requests between people in one room, and which rooms your friends are in.
import { env, runInDurableObject } from "cloudflare:test";
import { describe, expect, test, vi } from "vitest";
import { ROOM_GAMES, type RoomGameSlug } from "../src/games/list";
import type { Friends, FriendState, RoomFriends } from "../src/lib/friends/types";
import { MAX_FRIENDS, MAX_WAITING } from "./friends";
import worker from "./index";
import type { Room } from "./room";
import { roomByCode } from "./room-codes";
import { deleteAccount, mergeStatements } from "./auth";
import { call, getJson, newGuest } from "./test/helpers";
import { join, newRoom, type Client } from "./test/rooms";

type Guest = Awaited<ReturnType<typeof newGuest>>;

const post = (path: string, body: object, cookie?: string) => call(path, { method: "POST", body: JSON.stringify(body), cookie });
const list = (who: Guest) => getJson<Friends>("/api/friends", who.cookie);
const names = (people: { name: string }[]) => people.map((p) => p.name);
/** Asks a friendship question about `them`, in the room both are in. */
const act = async (code: string, who: Guest, them: Client, action: string, game = "hivemind") =>
  (await post(`/api/friends/room/${game}/${code}`, { playerId: them.you, action }, who.cookie)).json() as Promise<RoomFriends>;
const stateOf = async (code: string, who: Guest, them: Client): Promise<FriendState> =>
  (await getJson<RoomFriends>(`/api/friends/room/hivemind/${code}`, who.cookie))[them.you]!;

/** Ann and Bob in a new room, each a guest of their own. */
async function pair(game: string = "hivemind") {
  const [annUser, bobUser] = [await newGuest(), await newGuest()];
  const code = await newRoom(game);
  const ann = await join(game, code, "Ann", annUser.cookie);
  const bob = await join(game, code, "Bob", bobUser.cookie);
  await expect.poll(() => ann.names()).toEqual(["Ann", "Bob"]);
  return { annUser, bobUser, code, ann, bob };
}

/** The same, already friends. */
async function friends(game: string = "hivemind") {
  const all = await pair(game);
  await act(all.code, all.annUser, all.bob, "send", game);
  await act(all.code, all.bobUser, all.ann, "accept", game);
  return all;
}

const playing = async (who: Guest) => (await list(who)).playing;

describe("friend requests", () => {
  test("one asks, the other accepts, and both have a friend", async () => {
    const { annUser, bobUser, code, ann, bob } = await pair();
    expect(await stateOf(code, annUser, bob)).toBe("none");
    expect((await act(code, annUser, bob, "send"))[bob.you]).toBe("sent");
    // Bob's screen is told, and has it to answer.
    await expect.poll(() => bob.messages.some((m) => m.type === "friends")).toBe(true);
    expect(await stateOf(code, bobUser, ann)).toBe("got");
    expect(names((await list(bobUser)).requests)).toEqual(["Ann"]);
    expect(names((await list(annUser)).sent)).toEqual(["Bob"]);
    expect((await list(annUser)).friends).toEqual([]);

    expect((await act(code, bobUser, ann, "accept"))[ann.you]).toBe("friends");
    expect(await stateOf(code, annUser, bob)).toBe("friends");
    expect(names((await list(annUser)).friends)).toEqual(["Bob"]);
    expect(names((await list(bobUser)).friends)).toEqual(["Ann"]);
  });

  test("nobody can accept a request for someone else, or their own", async () => {
    const { annUser, bobUser, code, bob } = await pair();
    await act(code, annUser, bob, "send");
    expect(await act(code, annUser, bob, "accept")).toEqual({ error: "too_late" });
    expect(await stateOf(code, annUser, bob)).toBe("sent");
    const { id } = (await list(bobUser)).requests[0]!;
    for (const who of [annUser, await newGuest()]) await post(`/api/friends/${id}`, { action: "accept" }, who.cookie);
    expect((await list(annUser)).friends).toEqual([]);
    await post(`/api/friends/${id}`, { action: "remove" }, (await newGuest()).cookie);
    expect(names((await list(bobUser)).requests)).toEqual(["Ann"]);
  });

  test("a declined request isn't mentioned, and can't be sent again, even after cancelling it", async () => {
    const { annUser, bobUser, code, ann, bob } = await pair();
    await act(code, annUser, bob, "send");
    const told = ann.messages.filter((m) => m.type === "friends").length;
    await act(code, bobUser, ann, "decline");
    expect(ann.messages.filter((m) => m.type === "friends").length).toBe(told);
    expect(await stateOf(code, annUser, bob)).toBe("sent");
    expect(names((await list(annUser)).sent)).toEqual(["Bob"]);

    expect((await act(code, annUser, bob, "cancel"))[bob.you]).toBe("none");
    expect((await list(annUser)).sent).toEqual([]);
    expect((await act(code, annUser, bob, "send"))[bob.you]).toBe("sent");
    expect((await list(bobUser)).requests).toEqual([]);
    expect(await stateOf(code, bobUser, ann)).toBe("none");
    // Bob asking makes them friends: Ann's been waiting.
    expect((await act(code, bobUser, ann, "send"))[ann.you]).toBe("friends");
  });

  test("a cancelled request is gone, and can be sent again", async () => {
    const { annUser, bobUser, code, bob } = await pair();
    await act(code, annUser, bob, "send");
    await act(code, annUser, bob, "cancel");
    expect((await list(bobUser)).requests).toEqual([]);
    await act(code, annUser, bob, "send");
    expect(names((await list(bobUser)).requests)).toEqual(["Ann"]);
  });

  test("two people asking each other at once are friends", async () => {
    const { annUser, bobUser, code, ann, bob } = await pair();
    await Promise.all([act(code, annUser, bob, "send"), act(code, bobUser, ann, "send")]);
    expect((await list(annUser)).friends.length).toBe(1);
    expect((await list(bobUser)).friends.length).toBe(1);
    expect((await list(bobUser)).requests).toEqual([]);
  });

  test("removing a friend removes them for both, and they can be asked again", async () => {
    const { annUser, bobUser, code, bob } = await friends();
    const { id } = (await list(bobUser)).friends[0]!;
    const after = (await (await post(`/api/friends/${id}`, { action: "remove" }, bobUser.cookie)).json()) as Friends;
    expect(after.friends).toEqual([]);
    expect(await list(annUser)).toMatchObject({ friends: [], playing: [] });
    expect((await act(code, annUser, bob, "send"))[bob.you]).toBe("sent");
  });

  test("only someone in the room can see or ask who's in it, and nobody sees a user id", async () => {
    const { annUser, bobUser, code, bob } = await friends();
    const outsider = await newGuest();
    expect((await call(`/api/friends/room/hivemind/${code}`, { cookie: outsider.cookie })).status).toBe(403);
    expect((await post(`/api/friends/room/hivemind/${code}`, { playerId: bob.you, action: "send" }, outsider.cookie)).status).toBe(403);
    expect((await call(`/api/friends/room/hivemind/${code}`)).status).toBe(401);
    const seen = [
      await (await call("/api/friends", { cookie: annUser.cookie })).text(),
      await (await call(`/api/friends/room/hivemind/${code}`, { cookie: annUser.cookie })).text(),
      JSON.stringify(bob.messages),
    ].join();
    expect(seen).not.toContain(annUser.id);
    expect(seen).not.toContain(bobUser.id);
  });

  test("your other tab in the room isn't someone to be friends with", async () => {
    const { annUser, code } = await pair();
    const tab = await join("hivemind", code, "Ann2", annUser.cookie);
    expect(await stateOf(code, annUser, tab)).toBeUndefined();
    expect((await post(`/api/friends/room/hivemind/${code}`, { playerId: tab.you, action: "send" }, annUser.cookie)).status).toBe(400);
  });

  test("there's a limit to how many you can have", async () => {
    const { annUser, bobUser, code, bob } = await pair();
    const now = Date.now();
    const others = Array.from({ length: MAX_FRIENDS }, (_, i) => `u_other${i}`);
    await env.DB.batch(
      others.flatMap((id) => [
        env.DB.prepare("INSERT INTO users (id, created_at, last_seen_at) VALUES (?, ?, ?)").bind(id, now, now),
        env.DB.prepare("INSERT INTO friendships VALUES (?, ?, ?, 'sent', ?)").bind(`f_${id}`, annUser.id, id, now),
      ]),
    );
    const res = await post(`/api/friends/room/hivemind/${code}`, { playerId: bob.you, action: "send" }, annUser.cookie);
    expect(res.status).toBe(409);
    // Nor by accepting one.
    await env.DB.prepare("UPDATE friendships SET status = 'friends' WHERE from_user = ?").bind(annUser.id).run();
    await env.DB.prepare("INSERT INTO friendships VALUES ('f_bobs', ?, ?, 'sent', ?)").bind(bobUser.id, annUser.id, now).run();
    expect((await post("/api/friends/f_bobs", { action: "accept" }, annUser.cookie)).status).toBe(400);
    expect((await list(annUser)).friends.length).toBe(MAX_FRIENDS);
  });

  test("there's a limit to how many requests can wait for one person", async () => {
    const { annUser, bobUser, code, ann, bob } = await pair();
    const now = Date.now();
    await env.DB.batch(
      Array.from({ length: MAX_WAITING }, (_, i) => `u_pest${i}`).flatMap((id) => [
        env.DB.prepare("INSERT INTO users (id, created_at, last_seen_at) VALUES (?, ?, ?)").bind(id, now, now),
        env.DB.prepare("INSERT INTO friendships VALUES (?, ?, ?, 'sent', ?)").bind(`f_${id}`, id, bobUser.id, now),
      ]),
    );
    expect(await act(code, annUser, bob, "send")).toEqual({ error: "too_many" });
    // Bob can still ask.
    expect((await act(code, bobUser, ann, "send"))[ann.you]).toBe("sent");
  });

  test("accepting a request that's been cancelled says it didn't work, and accepting twice is fine", async () => {
    const { annUser, bobUser, code, bob } = await pair();
    await act(code, annUser, bob, "send");
    const first = (await list(bobUser)).requests[0]!.id;
    await act(code, annUser, bob, "cancel");
    expect((await post(`/api/friends/${first}`, { action: "accept" }, bobUser.cookie)).status).toBe(400);
    await act(code, annUser, bob, "send");
    const { id } = (await list(bobUser)).requests[0]!;
    for (let i = 0; i < 2; i++) expect((await post(`/api/friends/${id}`, { action: "accept" }, bobUser.cookie)).status).toBe(200);
  });

  test("sending again after being declined looks like any new request", async () => {
    const { annUser, bobUser, code, ann, bob } = await pair();
    await act(code, annUser, bob, "send");
    const { id } = (await list(annUser)).sent[0]!;
    await act(code, bobUser, ann, "decline");
    await act(code, annUser, bob, "cancel");
    await act(code, annUser, bob, "send");
    expect((await list(annUser)).sent[0]!.id).not.toBe(id);
  });

  test("a deleted account that's still in the room can't be asked, and stays emptied", async () => {
    const { annUser, bobUser, code, bob } = await pair();
    await env.DB.prepare("UPDATE users SET google_sub = 'bob' WHERE id = ?").bind(bobUser.id).run();
    const request = new Request("https://yakpack.fun/api/auth/delete", { method: "POST", headers: { cookie: bobUser.cookie } });
    expect((await deleteAccount(request, env)).status).toBe(200);
    expect(await stateOf(code, annUser, bob)).toBeUndefined();
    expect((await post(`/api/friends/room/hivemind/${code}`, { playerId: bob.you, action: "send" }, annUser.cookie)).status).toBe(400);
    bob.send({ type: "rename", name: "Bobby" });
    await expect.poll(() => bob.names()).toContain("Bobby");
    await new Promise((r) => setTimeout(r, 200));
    expect(await env.DB.prepare("SELECT display_name FROM users WHERE id = ?").bind(bobUser.id).first("display_name")).toBeNull();
  });

  test("trying codes doesn't tell which rooms there are, and only so many can be tried", async () => {
    const { code } = await pair();
    const { cookie } = await newGuest();
    const ask = async (c: string) => {
      const res = await call(`/api/friends/room/hivemind/${c}`, { cookie, headers: { "cf-connecting-ip": "203.0.113.50" } });
      return `${res.status} ${await res.text()}`;
    };
    expect(await ask(code)).toBe(await ask("ZZZZ"));
    // 60 a minute, counted afresh as each minute of the clock starts: enough tries to run out even if one starts midway.
    let stopped = false;
    for (let i = 0; i < 130 && !stopped; i++) stopped = (await ask("ZZZZ")).startsWith("429") && (await ask(code)).startsWith("429");
    expect(stopped).toBe(true);
  });

  test("everyone at one address has their own share of requests", async () => {
    const { annUser, bobUser } = await pair();
    const send = async (who: Guest) =>
      (
        await worker.fetch(
          new Request("https://yakpack.fun/api/friends/visible", {
            method: "POST",
            headers: { cookie: who.cookie, "cf-connecting-ip": "203.0.113.51" },
            body: JSON.stringify({ visible: true }),
          }),
          env,
        )
      ).status;
    // 30 a minute each, and a new minute may start midway (as above).
    let last = 0;
    for (let i = 0; i < 70 && last !== 429; i++) last = await send(annUser);
    expect(last).toBe(429);
    expect(await send(bobUser)).toBe(200);
  });

  test("someone new has nobody, and makes no one", async () => {
    expect(await getJson("/api/friends")).toMatchObject({ friends: [], playing: [], visible: true });
  });
});

describe("names", () => {
  const nameOf = async (who: Guest) => names((await list(who)).friends)[0];

  test("a friend goes by the last name they picked, never the room's name for them", async () => {
    const { annUser, bobUser, bob, code } = await friends();
    bob.send({ type: "rename", name: "Bobby" });
    await expect.poll(() => nameOf(annUser)).toBe("Bobby");
    bob.send({ type: "leave" });
    const next = await join("hivemind", code, "", bobUser.cookie);
    await expect.poll(() => next.names().length).toBe(2);
    await expect.poll(async () => (await playing(annUser)).length).toBe(1);
    expect(await nameOf(annUser)).toBe("Bobby");
  });

  test("someone who's only had the room's name goes by that", async () => {
    const [annUser, newUser] = [await newGuest(), await newGuest()];
    const code = await newRoom("hivemind");
    await join("hivemind", code, "Ann", annUser.cookie);
    const other = await join("hivemind", code, "", newUser.cookie);
    await act(code, annUser, other, "send");
    expect(names((await list(annUser)).sent)[0]).toMatch(/Yak$/);
  });
});

describe.each(ROOM_GAMES.map((g) => g.slug))("friends in a %s room", (game: RoomGameSlug) => {
  test("shows who's there, until they leave or drop out", async () => {
    const { annUser, bobUser, code, ann, bob } = await friends(game);
    await expect.poll(() => playing(annUser)).toMatchObject([{ game, code, lobby: true, players: 2, full: false }]);
    expect(names((await playing(annUser))[0]!.friends)).toEqual(["Bob"]);
    ann.send({ type: "leave" });
    await expect.poll(() => playing(bobUser)).toEqual([]);
    expect((await playing(annUser))[0]!.players).toBe(1);

    bob.close();
    await expect.poll(() => playing(annUser)).toEqual([]);
    await join(game, code, "Bob", bobUser.cookie);
    await expect.poll(async () => (await playing(annUser)).length).toBe(1);
  });

  test("follows them to another game, and says when it's full", async () => {
    const { annUser, code, ann, bob } = await friends(game);
    const to = game === "betcha" ? "slice" : "betcha";
    ann.send({ type: "switchGame", game: to });
    await expect.poll(() => bob.messages.some((m) => m.type === "moved")).toBe(true);
    await expect.poll(() => playing(annUser)).toEqual([]);

    // The most a room takes: whoever's in it doesn't count as shut out.
    const other = await friends(game);
    await runInDurableObject(roomByCode(env, other.code), (server) => {
      Object.defineProperty((server as unknown as Room).game, "maxPlayers", { value: 2 });
    });
    await expect.poll(async () => (await playing(other.annUser))[0]?.full).toBe(false);
    other.ann.send({ type: "leave" });
    await expect.poll(async () => (await playing(other.annUser))[0]?.players).toBe(1);
    await join(game, other.code, "Cat");
    await expect.poll(async () => (await playing(other.annUser))[0]?.full).toBe(true);
    expect(code).not.toBe(other.code);
  });
});

describe("rooms your friends are in", () => {
  test("two rooms of one game are two rooms, and a friend in two is in the last", async () => {
    const { annUser, bobUser, code, ann, bob } = await friends();
    ann.send({ type: "leave" });
    const cat = await newGuest();
    const second = await newRoom("hivemind");
    const catIn = await join("hivemind", second, "Cat", cat.cookie);
    const annIn = await join("hivemind", second, "Ann", annUser.cookie);
    await act(second, annUser, catIn, "send");
    await act(second, cat, annIn, "accept");
    annIn.send({ type: "leave" });
    await expect.poll(async () => (await playing(annUser)).map((r) => r.code).sort()).toEqual([code, second].sort());

    await join("hivemind", second, "Bob", bobUser.cookie);
    await expect.poll(async () => (await playing(annUser)).map((r) => names(r.friends))).toEqual([["Bob", "Cat"]]);
    // Leaving the first doesn't take them off the second.
    bob.send({ type: "leave" });
    await expect.poll(() => bob.closed).toBeTruthy();
    expect((await playing(annUser)).map((r) => r.code)).toEqual([second]);
  });

  test("closing a second room leaves you in the first", async () => {
    const { annUser, bobUser, code } = await friends();
    const second = await newRoom("betcha");
    const tab = await join("betcha", second, "Ann", annUser.cookie);
    await expect.poll(async () => (await playing(bobUser)).map((r) => r.code)).toEqual([second]);
    tab.send({ type: "leave" });
    await expect.poll(async () => (await playing(bobUser)).map((r) => r.code)).toEqual([code]);
  });

  test("someone the host removed isn't offered the room, even after it changes game", async () => {
    const { annUser, bobUser, code, ann, bob } = await friends();
    ann.send({ type: "kick", playerId: bob.you });
    await expect.poll(() => bob.closed).toBeTruthy();
    expect(await playing(bobUser)).toEqual([]);
    // Nor once they've signed in.
    const account = await newGuest();
    await env.DB.batch(mergeStatements(env, bobUser.id, account.id));
    expect(await playing(account)).toEqual([]);
    ann.send({ type: "switchGame", game: "dibs" });
    await expect.poll(() => ann.messages.some((m) => m.type === "moved")).toBe(true);
    await join("dibs", code, "Ann", annUser.cookie);
    await expect
      .poll(async () => await env.DB.prepare("SELECT game FROM playing WHERE user_id = ?").bind(annUser.id).first("game"))
      .toBe("dibs");
    expect(await playing(bobUser)).toEqual([]);
  });

  test("hiding takes you off their lists, and you still see them", async () => {
    const { annUser, bobUser } = await friends();
    await expect.poll(async () => (await playing(annUser)).length).toBe(1);
    expect(await (await post("/api/friends/visible", { visible: false }, bobUser.cookie)).json()).toMatchObject({ visible: false });
    expect(await playing(annUser)).toEqual([]);
    expect((await playing(bobUser)).length).toBe(1);
    await post("/api/friends/visible", { visible: true }, bobUser.cookie);
    expect((await playing(annUser)).length).toBe(1);
  });

  test("a request alone doesn't show where they are", async () => {
    const { annUser, bobUser, code, bob } = await pair();
    await act(code, annUser, bob, "send");
    expect(await playing(annUser)).toEqual([]);
    expect(await playing(bobUser)).toEqual([]);
  });

  test("a row whose room has gone isn't shown", async () => {
    const { annUser, bobUser, ann, bob } = await friends();
    ann.send({ type: "leave" });
    bob.send({ type: "leave" });
    await expect.poll(() => playing(annUser)).toEqual([]);
    await env.DB.prepare("INSERT OR REPLACE INTO playing VALUES (?, 'slice', 'ZZZZ', 1)").bind(bobUser.id).run();
    expect(await playing(annUser)).toEqual([]);
  });

  test("a Daily is never one of them", async () => {
    const { annUser, bobUser, ann, bob } = await friends();
    ann.send({ type: "leave" });
    bob.send({ type: "leave" });
    await expect.poll(() => bob.closed).toBeTruthy();
    const { day } = await getJson<{ day: string }>("/api/daily", bobUser.cookie);
    const res = await call(`/api/slice/daily/${day}/ws?name=Bob`, { cookie: bobUser.cookie, headers: { upgrade: "websocket" } });
    expect(res.status).toBe(101);
    res.webSocket!.accept();
    await vi.waitFor(async () => expect(await playing(annUser)).toEqual([]));
    expect(await env.DB.prepare("SELECT COUNT(*) AS n FROM playing WHERE user_id = ?").bind(bobUser.id).first("n")).toBe(0);
    res.webSocket!.close();
  });

  test("a game carries on when the friends tables don't work", async () => {
    const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
    await env.DB.batch([env.DB.prepare("DROP TABLE playing"), env.DB.prepare("DROP TABLE friendships")]);
    try {
      const [a, b] = [await newGuest(), await newGuest()];
      const code = await newRoom("hivemind");
      const ann = await join("hivemind", code, "Ann", a.cookie);
      await join("hivemind", code, "Bob", b.cookie);
      await expect.poll(() => ann.names()).toEqual(["Ann", "Bob"]);
      ann.send({ type: "rename", name: "Anna" });
      await expect.poll(() => ann.names()).toEqual(["Anna", "Bob"]);
      expect((await call("/api/friends", { cookie: a.cookie })).status).toBe(500);
    } finally {
      quiet.mockRestore();
      const sql = env.TEST_MIGRATIONS.filter((m) => /^001[45]/.test(m.name)).flatMap((m) =>
        m.queries.filter((q) => !q.includes("ALTER TABLE users")),
      );
      await env.DB.batch(sql.map((q) => env.DB.prepare(q)));
    }
  });
});

describe("signing in", () => {
  const merge = (from: Guest, to: Guest) => env.DB.batch(mergeStatements(env, from.id, to.id));

  test("a guest's friends come along, with a room they're still in", async () => {
    const { annUser, bobUser, code } = await friends();
    const account = await newGuest();
    await merge(bobUser, account);
    expect(names((await list(annUser)).friends)).toEqual(["Bob"]);
    expect(names((await list(account)).friends)).toEqual(["Ann"]);
    // The room still knows them as the guest.
    expect((await playing(annUser))[0]).toMatchObject({ code, friends: [{ name: "Bob" }] });
    expect(Object.values(await getJson<RoomFriends>(`/api/friends/room/hivemind/${code}`, annUser.cookie))).toEqual(["friends"]);
  });

  test("someone both know stays once, as a friend if either got that far", async () => {
    const { annUser, bobUser, code, ann, bob } = await friends();
    const account = await newGuest();
    const acc = await join("hivemind", code, "Acc", account.cookie);
    await act(code, account, ann, "send");
    // And the guest and the account know each other, which is nobody.
    await act(code, bobUser, acc, "send");
    await merge(bobUser, account);
    expect(names((await list(annUser)).friends).length).toBe(1);
    expect(await list(account)).toMatchObject({ friends: [{ name: "Ann" }], requests: [], sent: [] });
    expect((await list(annUser)).requests).toEqual([]);
    expect(bob.closed).toBeNull();
  });

  test("a guest who hid stays hidden", async () => {
    const { annUser, bobUser } = await friends();
    await post("/api/friends/visible", { visible: false }, bobUser.cookie);
    const account = await newGuest();
    await merge(bobUser, account);
    expect((await list(account)).visible).toBe(false);
    expect(await playing(annUser)).toEqual([]);
  });

  test("deleting an account takes it off everyone's lists", async () => {
    const { annUser, bobUser } = await friends();
    await env.DB.prepare("UPDATE users SET google_sub = 'g1' WHERE id = ?").bind(bobUser.id).run();
    expect((await post("/api/auth/delete", {}, bobUser.cookie)).status).toBe(200);
    expect(await list(annUser)).toMatchObject({ friends: [], playing: [] });
  });
});
