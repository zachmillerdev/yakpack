// Friends (docs/friends.md): requests between people in the same room, your list, and which rooms your friends are in.
//
// A browser never sees anyone's user id: in a room it says which player, and on the Friends page which friendship.
import { ROOM_GAMES, slugPattern, type RoomGameSlug } from "../src/games/list";
import type {
  FriendAction,
  FriendEntry,
  Friends,
  FriendsMessage,
  FriendsRoom,
  FriendState,
  RoomFriendAction,
  RoomFriends,
} from "../src/lib/friends/types";
import { isDefaultName } from "../src/lib/rooms/names";
import { CODE_PATTERN } from "../src/lib/rooms/protocol";
import type { Env } from "./env";
import { json, overLimit } from "./http";
import { switchRooms } from "./room-codes";
import type { RoomLook } from "./room-server";
import { currentUser, newId, type User } from "./session";

/** The most friends and unanswered requests one person can have. */
export const MAX_FRIENDS = 200;
/** The most rooms asked about in one go (a Worker can only make so many requests). */
const MAX_ROOMS = 20;
/** A `playing` row this old was left behind by a room that never got to clear it. */
const STALE_MS = 2 * 24 * 60 * 60 * 1000;

const ROOM_PATH = new RegExp(`^/api/friends/room/${slugPattern(ROOM_GAMES)}/([A-Z]+)$`);
const ENTRY_PATH = /^\/api\/friends\/(f_[A-Za-z0-9_-]+)$/;

const NOBODY: Friends = { friends: [], requests: [], sent: [], playing: [], visible: true };

interface Row {
  id: string;
  from_user: string;
  to_user: string;
  status: "sent" | "friends" | "declined" | "withdrawn";
}

/** The answer for a friends address (see the list in index.ts), or null if it isn't one. */
export async function friendsRoutes(request: Request, env: Env, pathname: string): Promise<Response | null> {
  const room = pathname.match(ROOM_PATH);
  const entry = pathname.match(ENTRY_PATH);
  const visible = pathname === "/api/friends/visible";
  if (pathname !== "/api/friends" && !visible && !room && !entry) return null;
  const reading = request.method === "GET" && !entry && !visible;
  if (!reading && (request.method !== "POST" || pathname === "/api/friends")) return json({ error: "method_not_allowed" }, 405);

  const me = await currentUser(request, env);
  if (!me) return reading && !room ? json(NOBODY) : json({ error: "no_session" }, 401);
  if (!reading && (await overLimit(env.FRIENDS_LIMITER, request))) return json({ error: "rate_limited" }, 429);
  const body = reading ? {} : (((await request.json().catch(() => null)) ?? {}) as Record<string, unknown>);

  if (room) return inRoom(env, me, room[1] as RoomGameSlug, room[2]!, reading ? null : body);
  if (visible) {
    if (typeof body.visible !== "boolean") return json({ error: "bad_request" }, 400);
    await env.DB.prepare("UPDATE users SET hide_playing = ? WHERE id = ?")
      .bind(body.visible ? 0 : 1, me.id)
      .run();
  }
  if (entry && !(await act(env, me.id, entry[1]!, body.action as FriendAction))) return json({ error: "bad_request" }, 400);
  return json(await myFriends(env, me));
}

// ── Your list ───────────────────────────────────────────────────────────────

const nameOf = (name: string | null) => name ?? "Yak";

async function myFriends(env: Env, me: User): Promise<Friends> {
  const db = env.DB;
  const [people, rooms, mine] = await db.batch([
    db
      .prepare(
        `SELECT f.id, f.from_user, f.to_user, f.status, u.id AS other, u.display_name AS name, u.hide_playing AS hidden
           FROM friendships f JOIN users u ON u.id = CASE WHEN f.from_user = ?1 THEN f.to_user ELSE f.from_user END
          WHERE f.from_user = ?1 OR f.to_user = ?1
          ORDER BY u.display_name COLLATE NOCASE, f.id`,
      )
      .bind(me.id),
    // Who each player is now: someone can sign in with a room open, which then still knows them as the guest they were.
    db
      .prepare(
        `SELECT p.game, p.code, p.user_id, COALESCE(u.merged_into, u.id) AS who
           FROM playing p JOIN users u ON u.id = p.user_id
          WHERE COALESCE(u.merged_into, u.id) IN (
                  SELECT CASE WHEN from_user = ?1 THEN to_user ELSE from_user END
                    FROM friendships WHERE status = 'friends' AND (from_user = ?1 OR to_user = ?1))
          ORDER BY p.since DESC`,
      )
      .bind(me.id),
    db.prepare("SELECT hide_playing AS hidden FROM users WHERE id = ?").bind(me.id),
  ]);
  const lists: Pick<Friends, "friends" | "requests" | "sent"> = { friends: [], requests: [], sent: [] };
  const showing = new Map<string, FriendEntry>();
  for (const row of people!.results as (Row & { other: string; name: string | null; hidden: number })[]) {
    const person = { id: row.id, name: nameOf(row.name) };
    const state = stateFor(row, me.id);
    if (state === "friends") {
      lists.friends.push(person);
      if (!row.hidden) showing.set(row.other, person);
    } else if (state === "sent") lists.sent.push(person);
    else if (state === "got") lists.requests.push(person);
  }

  const byRoom = new Map<string, { game: RoomGameSlug; code: string; friends: { userId: string; person: FriendEntry }[] }>();
  for (const p of rooms!.results as { game: RoomGameSlug; code: string; user_id: string; who: string }[]) {
    const person = showing.get(p.who);
    if (!person) continue;
    const key = `${p.game}/${p.code}`;
    const there = byRoom.get(key) ?? { game: p.game, code: p.code, friends: [] };
    there.friends.push({ userId: p.user_id, person });
    byRoom.set(key, there);
  }
  const looked = await Promise.all([...byRoom.values()].slice(0, MAX_ROOMS).map((r) => friendsRoom(env, me.id, r)));
  const playing = looked.filter((r) => r != null).sort((a, b) => Number(a.full) - Number(b.full) || Number(b.lobby) - Number(a.lobby));
  return { ...lists, playing, visible: !(mine!.results[0] as { hidden: number } | undefined)?.hidden };
}

/** A room as `me` is shown it, once the room itself has said who's in it. Null if there's nothing to join. */
async function friendsRoom(
  env: Env,
  me: string,
  { game, code, friends }: { game: RoomGameSlug; code: string; friends: { userId: string; person: FriendEntry }[] },
): Promise<FriendsRoom | null> {
  const look = await lookAt(env, game, code).catch((err: unknown) => {
    console.error("Couldn't ask a friend's room", err);
    return null;
  });
  // The host removed them: they can still come back with the code, but aren't invited to.
  if (!look || look.kicked.includes(me)) return null;
  const here = new Map<string, FriendEntry>();
  for (const f of friends) if (look.players.some((p) => p.here && p.userId === f.userId)) here.set(f.person.id, f.person);
  if (!here.size) return null;
  const seats = look.players.filter((p) => !p.left);
  const full = seats.length >= look.max && !seats.some((p) => p.userId === me);
  return { game, code, friends: [...here.values()], lobby: look.lobby, players: seats.length, max: look.max, full };
}

const roomStub = (env: Env, game: RoomGameSlug, code: string) => {
  const rooms = switchRooms(env, game);
  return rooms.get(rooms.idFromName(code));
};

/** Who's in a room, or null if there isn't one to join there. */
async function lookAt(env: Env, game: RoomGameSlug, code: string): Promise<RoomLook | null> {
  const res = await roomStub(env, game, code).fetch("https://room/look");
  return res.ok ? ((await res.json()) as RoomLook) : null;
}

// ── One friendship ──────────────────────────────────────────────────────────

/** How a friendship looks to `me`. Whoever sent a declined request isn't told: to them it's still sent. */
function stateFor(row: Row | null | undefined, me: string): FriendState {
  if (!row) return "none";
  if (row.status === "friends") return "friends";
  if (row.from_user === me) return row.status === "withdrawn" ? "none" : "sent";
  return row.status === "sent" ? "got" : "none";
}

/** Do something about one friendship. False if it isn't something `me` can do. */
async function act(env: Env, me: string, id: string, action: FriendAction): Promise<boolean> {
  const run = async (...sql: string[]) => {
    await env.DB.batch(sql.map((s) => env.DB.prepare(s).bind(id, me)));
    return true;
  };
  switch (action) {
    case "accept":
      return run("UPDATE friendships SET status = 'friends' WHERE id = ? AND to_user = ? AND status = 'sent'");
    case "decline":
      return run("UPDATE friendships SET status = 'declined' WHERE id = ? AND to_user = ? AND status = 'sent'");
    case "cancel":
      return run(
        "DELETE FROM friendships WHERE id = ? AND from_user = ? AND status = 'sent'",
        // Kept, or cancelling would be a way to ask again.
        "UPDATE friendships SET status = 'withdrawn' WHERE id = ? AND from_user = ? AND status = 'declined'",
      );
    case "remove":
      return run("DELETE FROM friendships WHERE id = ?1 AND (from_user = ?2 OR to_user = ?2) AND status = 'friends'");
    default:
      return false;
  }
}

const PAIR = "min(from_user, to_user) = min(?1, ?2) AND max(from_user, to_user) = max(?1, ?2)";

/** Ask someone to be friends. Someone who'd asked you already becomes one. False if you have too many. */
async function send(env: Env, me: string, other: string): Promise<boolean> {
  const db = env.DB;
  const count = await db
    .prepare("SELECT COUNT(*) AS n FROM friendships WHERE from_user = ?1 OR (to_user = ?1 AND status = 'friends')")
    .bind(me)
    .first<number>("n");
  const pair = (sql: string) => db.prepare(`${sql} AND ${PAIR}`).bind(me, other);
  const room = (count ?? 0) < MAX_FRIENDS;
  await db.batch([
    // They'd asked: whether that's still waiting, or was declined earlier.
    pair("UPDATE friendships SET status = 'friends' WHERE from_user = ?2 AND status IN ('sent', 'declined')"),
    pair("UPDATE friendships SET from_user = ?1, to_user = ?2, status = 'sent' WHERE from_user = ?2 AND status = 'withdrawn'"),
    pair("UPDATE friendships SET status = 'declined' WHERE from_user = ?1 AND status = 'withdrawn'"),
    ...(room
      ? [
          db
            .prepare("INSERT OR IGNORE INTO friendships (id, from_user, to_user, status, created_at) VALUES (?, ?, ?, 'sent', ?)")
            .bind(newId("f"), me, other, Date.now()),
        ]
      : []),
  ]);
  if (room) return true;
  return stateFor(await pair("SELECT * FROM friendships WHERE 1").first<Row>(), me) !== "none";
}

// ── In a room ───────────────────────────────────────────────────────────────

/** Everyone in your room as friends or not, after doing `body` (a RoomFriendAction for one player) if there is one. */
async function inRoom(env: Env, me: User, game: RoomGameSlug, code: string, body: Record<string, unknown> | null): Promise<Response> {
  const look = CODE_PATTERN.test(code) ? await lookAt(env, game, code) : null;
  if (!look) return json({ error: "no_room" }, 404);
  const users = await whoIs(
    env,
    look.players.map((p) => p.userId),
  );
  const players = look.players.flatMap((p) => {
    const user = p.userId ? users.get(p.userId) : undefined;
    return user ? [{ ...p, user }] : [];
  });
  // Only someone who's in it can ask who else is.
  if (!players.some((p) => p.user === me.id && !p.left)) return json({ error: "not_here" }, 403);
  const others = players.filter((p) => p.user !== me.id);

  if (body) {
    const target = others.find((p) => p.id === body.playerId);
    const action = body.action as RoomFriendAction;
    if (!target) return json({ error: "bad_request" }, 400);
    if (action === "send") {
      // Someone who's never had a name gets the one they have here, so there's something to list them under.
      const named = players.filter((p) => p.user === me.id || p.user === target.user);
      const name = env.DB.prepare("UPDATE users SET display_name = ? WHERE id = ? AND display_name IS NULL");
      await env.DB.batch(named.map((p) => name.bind(p.name, p.user)));
      if (!(await send(env, me.id, target.user))) return json({ error: "too_many" }, 409);
    } else {
      const row = await env.DB.prepare(`SELECT * FROM friendships WHERE ${PAIR}`).bind(me.id, target.user).first<Row>();
      if (!["cancel", "accept", "decline"].includes(action)) return json({ error: "bad_request" }, 400);
      if (row) await act(env, me.id, row.id, action);
    }
    // They hear at once. (Not that they were declined.)
    if (action !== "decline") {
      const bookmark = "getBookmark" in env.DB ? env.DB.getBookmark() : null;
      const message: FriendsMessage = { type: "friends", bookmark };
      const to = players.filter((p) => p.user === target.user).map((p) => p.id);
      await roomStub(env, game, code)
        .fetch("https://room/tell", { method: "POST", body: JSON.stringify({ to, message }) })
        .catch((err: unknown) => console.error("Couldn't tell a player about a friend request", err));
    }
  }

  const { results } = await env.DB.prepare("SELECT id, from_user, to_user, status FROM friendships WHERE from_user = ?1 OR to_user = ?1")
    .bind(me.id)
    .all<Row>();
  const states: RoomFriends = {};
  for (const p of others) {
    const row = results.find((r) => r.from_user === p.user || r.to_user === p.user);
    states[p.id] = stateFor(row, me.id);
  }
  return json(states);
}

/** Who each user is now: a guest who's signed in since is their account. */
async function whoIs(env: Env, ids: (string | undefined)[]): Promise<Map<string, string>> {
  const { results } = await env.DB.prepare(
    "SELECT id, COALESCE(merged_into, id) AS who FROM users WHERE id IN (SELECT value FROM json_each(?))",
  )
    .bind(JSON.stringify(ids.filter(Boolean)))
    .all<{ id: string; who: string }>();
  return new Map(results.map((r) => [r.id, r.who]));
}

// ── From the rooms ──────────────────────────────────────────────────────────

/** Who's in a room, by user id, with the name they have there. */
export type Here = Record<string, string>;

/** A room's players have changed from `before` to `now`: keep `playing` (and the names they picked) up to date. */
export async function savePlaying(env: Env, game: RoomGameSlug, code: string, before: Here, now: Here): Promise<void> {
  const db = env.DB;
  const work: D1PreparedStatement[] = [];
  for (const [user, name] of Object.entries(now)) {
    if (before[user] == null)
      work.push(
        db.prepare("INSERT OR REPLACE INTO playing (user_id, game, code, since) VALUES (?, ?, ?, ?)").bind(user, game, code, Date.now()),
      );
    if (before[user] !== name && !isDefaultName(name))
      work.push(
        db
          .prepare("UPDATE users SET display_name = ? WHERE id = (SELECT COALESCE(merged_into, id) FROM users WHERE id = ?)")
          .bind(name, user),
      );
  }
  for (const user of Object.keys(before))
    // Only this room's: they may be in another by now.
    if (now[user] == null) work.push(db.prepare("DELETE FROM playing WHERE user_id = ? AND game = ? AND code = ?").bind(user, game, code));
  if (work.length) await db.batch(work);
}

/** Nightly: rows left behind by rooms that never got to clear them. */
export async function clearStalePlaying(env: Env): Promise<void> {
  await env.DB.prepare("DELETE FROM playing WHERE since < ?")
    .bind(Date.now() - STALE_MS)
    .run();
}

/**
 * Part of a guest becoming an account (mergeStatements in auth.ts): their friends come along. Where both know someone,
 * the account's stays, unless only the guest's got as far as friends. Before `move`, which moves the rest.
 */
export function mergeFriends(env: Env, from: string, to: string): D1PreparedStatement[] {
  const db = env.DB;
  const other = (user: string) => `CASE WHEN from_user = ${user} THEN to_user ELSE from_user END`;
  return [
    db.prepare(`DELETE FROM friendships WHERE ${PAIR}`).bind(from, to),
    db
      .prepare(
        `DELETE FROM friendships WHERE status <> 'friends' AND (from_user = ?2 OR to_user = ?2) AND ${other("?2")} IN (
           SELECT ${other("?1")} FROM friendships WHERE status = 'friends' AND (from_user = ?1 OR to_user = ?1))`,
      )
      .bind(from, to),
    db.prepare("UPDATE OR IGNORE friendships SET from_user = ?2 WHERE from_user = ?1").bind(from, to),
    db.prepare("UPDATE OR IGNORE friendships SET to_user = ?2 WHERE to_user = ?1").bind(from, to),
    db.prepare("DELETE FROM friendships WHERE from_user = ?1 OR to_user = ?1").bind(from),
    // The name friends know them by, and staying hidden.
    db
      .prepare(
        `UPDATE users SET display_name = COALESCE(display_name, g.name), hide_playing = max(hide_playing, g.hidden)
           FROM (SELECT display_name AS name, hide_playing AS hidden FROM users WHERE id = ?1) AS g WHERE users.id = ?2`,
      )
      .bind(from, to),
  ];
}
