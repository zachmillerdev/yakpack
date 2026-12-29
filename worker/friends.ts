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
/** The most unanswered requests waiting for one person: enough for any party, and few enough to clear if someone's a pest. */
export const MAX_WAITING = 30;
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
  // Each person's own, as a house full of players shares one address. That has a higher limit, or new guests get round it.
  if (!reading) {
    const mine = env.FRIENDS_LIMITER && !(await env.FRIENDS_LIMITER.limit({ key: me.id })).success;
    if (mine || (await overLimit(env.FRIENDS_HOUSE_LIMITER, request))) return json({ error: "rate_limited" }, 429);
  }
  const body = reading ? {} : (((await request.json().catch(() => null)) ?? {}) as Record<string, unknown>);

  if (room) return inRoom(request, env, me, room[1] as RoomGameSlug, room[2]!, reading ? null : body);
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
        `SELECT p.game, p.code, COALESCE(u.merged_into, u.id) AS who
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

  const rows = (rooms!.results as { game: RoomGameSlug; code: string; who: string }[]).filter((p) => showing.has(p.who));
  const playing = (await friendsRooms(env, me.id, rows, showing)).sort(
    (a, b) => Number(a.full) - Number(b.full) || Number(b.lobby) - Number(a.lobby),
  );
  return { ...lists, playing, visible: !(mine!.results[0] as { hidden: number } | undefined)?.hidden };
}

/**
 * The rooms `me` can join, once each has said who's in it. `rows`: where `playing` has each friend, newest first. Someone
 * in several rooms is only in the newest. `showing`: friends who can be seen, by user id.
 */
async function friendsRooms(
  env: Env,
  me: string,
  rows: { game: RoomGameSlug; code: string; who: string }[],
  showing: Map<string, FriendEntry>,
): Promise<FriendsRoom[]> {
  const keyOf = (r: { game: string; code: string }) => `${r.game}/${r.code}`;
  const asked = [...new Map(rows.map((r) => [keyOf(r), { game: r.game, code: r.code }])).values()].slice(0, MAX_ROOMS);
  if (!asked.length) return [];
  const looks = await Promise.all(
    asked.map(({ game, code }) =>
      lookAt(env, game, code).catch((err: unknown) => {
        console.error("Couldn't ask a friend's room", err);
        return null;
      }),
    ),
  );
  // A room knows people as who they were when they joined.
  const users = await whoIs(
    env,
    looks.flatMap((look) => (look ? [...look.players.map((p) => p.userId), ...look.kicked] : [])),
  );
  const who = (id: string | undefined) => (id ? users.get(id) : undefined);
  const rooms = new Map(
    asked.flatMap(({ game, code }, i): [string, { look: RoomLook; room: FriendsRoom }][] => {
      const look = looks[i];
      // The host removed them: they can still come back with the code, but aren't invited to.
      if (!look || look.kicked.some((id) => who(id) === me)) return [];
      const seats = look.players.filter((p) => !p.left);
      const full = seats.length >= look.max && !seats.some((p) => who(p.userId) === me);
      return [
        [keyOf({ game, code }), { look, room: { game, code, friends: [], lobby: look.lobby, players: seats.length, max: look.max, full } }],
      ];
    }),
  );
  const placed = new Set<string>();
  for (const row of rows) {
    const there = rooms.get(keyOf(row));
    if (!there || placed.has(row.who) || !there.look.players.some((p) => p.here && who(p.userId) === row.who)) continue;
    placed.add(row.who);
    there.room.friends.push(showing.get(row.who)!);
  }
  return [...rooms.values()].map((r) => r.room).filter((r) => r.friends.length);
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
  const accepted = async () => {
    await run(`UPDATE friendships SET status = 'friends' WHERE id = ? AND to_user = ?2 AND status = 'sent' AND ${hasRoom("?2")}`);
    // (Accepted in another tab is fine. Cancelled by now, or too many friends, isn't.)
    const row = await env.DB.prepare("SELECT status FROM friendships WHERE id = ? AND to_user = ?").bind(id, me).first<Row>();
    return row?.status === "friends";
  };
  switch (action) {
    case "accept":
      return accepted();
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

/** SQL for whether someone can have another friend. */
const hasRoom = (user: string) =>
  `(SELECT COUNT(*) FROM friendships WHERE status = 'friends' AND (from_user = ${user} OR to_user = ${user})) < ${MAX_FRIENDS}`;

/** Ask someone to be friends. Someone who'd asked you already becomes one. False if either of you has too many. */
async function send(env: Env, me: string, other: string): Promise<boolean> {
  const db = env.DB;
  const pair = (sql: string) => db.prepare(`${sql} AND ${PAIR}`).bind(me, other);
  await db.batch([
    // They'd asked: whether that's still waiting, or was declined earlier.
    pair(`UPDATE friendships SET status = 'friends' WHERE from_user = ?2 AND status IN ('sent', 'declined') AND ${hasRoom("?1")}`),
    pair("UPDATE friendships SET from_user = ?1, to_user = ?2, status = 'sent' WHERE from_user = ?2 AND status = 'withdrawn'"),
    // (With a new id, like any new request: the same one again would tell them it was declined.)
    pair(
      "UPDATE friendships SET id = 'f_' || lower(hex(randomblob(12))), status = 'declined' WHERE from_user = ?1 AND status = 'withdrawn'",
    ),
    db
      .prepare(
        `INSERT OR IGNORE INTO friendships (id, from_user, to_user, status, created_at) SELECT ?3, ?1, ?2, 'sent', ?4
          WHERE (SELECT COUNT(*) FROM friendships WHERE (from_user = ?1 AND status <> 'withdrawn') OR (to_user = ?1 AND status = 'friends')) < ${MAX_FRIENDS}
            AND (SELECT COUNT(*) FROM friendships WHERE to_user = ?2 AND status = 'sent') < ${MAX_WAITING}`,
      )
      .bind(me, other, newId("f"), Date.now()),
  ]);
  const state = stateFor(await pair("SELECT * FROM friendships WHERE 1").first<Row>(), me);
  return state === "sent" || state === "friends";
}

// ── In a room ───────────────────────────────────────────────────────────────

/** Everyone in your room as friends or not, after doing `body` (a RoomFriendAction for one player) if there is one. */
async function inRoom(
  request: Request,
  env: Env,
  me: User,
  game: RoomGameSlug,
  code: string,
  body: Record<string, unknown> | null,
): Promise<Response> {
  const look = CODE_PATTERN.test(code) ? await lookAt(env, game, code) : null;
  const users = await whoIs(env, look?.players.map((p) => p.userId) ?? []);
  const players = (look?.players ?? []).flatMap((p) => {
    const user = p.userId ? users.get(p.userId) : undefined;
    return user ? [{ ...p, user }] : [];
  });
  // Only someone who's in it can ask who else is. The same answer as for no room, and only so many: or trying codes would
  // find rooms, past the limit on looking them up (room-routes.ts).
  if (!players.some((p) => p.user === me.id && !p.left)) {
    if (await overLimit(env.LOOKUP_LIMITER, request, "friends:")) return json({ error: "rate_limited" }, 429);
    return json({ error: "not_here" }, 403);
  }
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
      const done = !!row && (await act(env, me.id, row.id, action));
      if (action === "accept" && !done) return json({ error: "too_late" }, 409);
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

/** SQL for a user who's still someone: not what's left of a deleted account (deleteAccount), which nobody can sign in to. */
const EXISTS = "(google_sub IS NOT NULL OR merged_into IS NOT NULL OR EXISTS (SELECT 1 FROM sessions s WHERE s.user_id = users.id))";

/** Who each user is now: a guest who's signed in since is their account. Without anyone who's deleted theirs. */
async function whoIs(env: Env, ids: (string | undefined)[]): Promise<Map<string, string>> {
  const { results } = await env.DB.prepare(
    `SELECT id, COALESCE(merged_into, id) AS who FROM users WHERE id IN (SELECT value FROM json_each(?)) AND ${EXISTS}`,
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
          .prepare(`UPDATE users SET display_name = ? WHERE id = (SELECT COALESCE(merged_into, id) FROM users WHERE id = ?) AND ${EXISTS}`)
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
