// Helpers for room tests: making rooms, joining them, waiting for a phase, and reaching inside a room's Durable Object.
import { env, runInDurableObject } from "cloudflare:test";
import { call, connect, type Client } from "./helpers";

export type Game = "ballpark" | "slice" | "dibs" | "offside" | "betcha";

/** A state message, as either room sends it. */
export interface StateMsg<View> {
  type: "state";
  room: View;
  you: string;
  /** The server's clock as it was sent. */
  now?: number;
}

/** A new room's code. */
export async function createRoom(game: Game): Promise<string> {
  const res = await call(`/api/${game}/rooms`, { method: "POST" });
  return ((await res.json()) as { code: string }).code;
}

/** A player in a room: their connection, id, reconnect token and latest view. */
export interface Player<View> extends Client {
  id: string;
  token: string;
  /** The next state message, optionally one that matches. */
  state(match?: (room: View) => boolean): Promise<View>;
}

/** Join a room as `name` (as the guest with `cookie`, if given), and wait to be welcomed. */
export async function join<View>(
  game: Game,
  code: string,
  name: string,
  opts: { cookie?: string; token?: string } = {},
): Promise<Player<View>> {
  const query = new URLSearchParams({ name, ...(opts.token ? { token: opts.token } : {}) });
  return welcome<View>(await connect(`/api/${game}/rooms/${code}/ws?${query}`, opts.cookie));
}

/** Wait for a client's welcome, and give it the player helpers. */
export async function welcome<View>(client: Client): Promise<Player<View>> {
  const w = await client.next<{ playerId: string; token: string }>((m) => m.type === "welcome" || m.type === "error");
  if (!("playerId" in w)) throw new Error(`Not welcomed: ${JSON.stringify(w)}`);
  return {
    ...client,
    id: w.playerId,
    token: w.token,
    state: async (match = () => true) =>
      (await client.next<StateMsg<View>>((m) => m.type === "state" && match((m as unknown as StateMsg<View>).room))).room,
  };
}

/** The error a join is refused with. */
export async function refused(game: Game, code: string, name: string, opts: { cookie?: string; token?: string } = {}): Promise<string> {
  const query = new URLSearchParams({ name, ...(opts.token ? { token: opts.token } : {}) });
  const client = await connect(`/api/${game}/rooms/${code}/ws?${query}`, opts.cookie);
  return (await client.next<{ error: string }>((m) => m.type === "error" || m.type === "welcome")).error;
}

/** The Durable Object for a room code (or a daily's name, "daily:<day>:<user id>"). */
export function roomStub(game: Game, name: string): DurableObjectStub {
  const ns = {
    ballpark: env.BALLPARK_ROOMS,
    slice: env.SLICE_ROOMS,
    dibs: env.DIBS_ROOMS,
    offside: env.OFFSIDE_ROOMS,
    betcha: env.BETCHA_ROOMS,
  }[game];
  return ns.get(ns.idFromName(name));
}

/** Change a room's saved state directly (to move its clocks into the past, say). */
export function editRoom<State>(game: Game, name: string, edit: (room: State) => void): Promise<void> {
  return runInDurableObject(roomStub(game, name), async (instance: unknown, state) => {
    const room = (instance as { room: State }).room;
    edit(room);
    await state.storage.put("room", room);
  });
}

/** A room's state as the Durable Object holds it, or null once it's been deleted. */
export function readRoom<State>(game: Game, name: string): Promise<State | null> {
  return runInDurableObject(roomStub(game, name), (instance: unknown) => (instance as { room: State | null }).room);
}

/** Wait until `check` passes (polling), for things that happen in the background, like a room noticing a disconnect. */
export async function eventually(check: () => Promise<boolean>, timeoutMs = 2000): Promise<void> {
  const until = Date.now() + timeoutMs;
  while (!(await check())) {
    if (Date.now() > until) throw new Error("Timed out waiting");
    await new Promise((r) => setTimeout(r, 10));
  }
}

/** Close a player's connection, and wait until the room has noticed. */
export async function drop(game: Game, name: string, player: { ws: WebSocket; id: string }): Promise<void> {
  player.ws.close(1000);
  await eventually(async () => {
    const room = await readRoom<{ players: { id: string; connected: boolean }[] }>(game, name);
    return !room || !room.players.find((p) => p.id === player.id)?.connected;
  });
}
