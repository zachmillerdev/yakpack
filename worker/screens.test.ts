import { runDurableObjectAlarm, runInDurableObject } from "cloudflare:test";
import { describe, expect, it } from "vitest";
import { connect } from "./test/helpers";
import { createRoom, join, roomStub, type Game } from "./test/rooms";
import { nextScreenCheck, SCREEN, SCREEN_CHECK_MS, SCREEN_SILENT_MS } from "./screens";

/** Make the room's TVs look as if they connected `ago` ms ago. */
const connectedAgo = (game: Game, code: string, ago: number) =>
  runInDurableObject(roomStub(game, code), (_, state) => {
    for (const ws of state.getWebSockets(SCREEN)) ws.serializeAttachment({ since: Date.now() - ago });
  });

/** How many TVs the room still has. */
const openScreens = (game: Game, code: string) =>
  runInDurableObject(
    roomStub(game, code),
    (_, state) => state.getWebSockets(SCREEN).filter((ws) => ws.readyState === WebSocket.OPEN).length,
  );

describe.each(["slice", "ballpark", "dibs"] as const)("a TV in a %s room", (game) => {
  async function room() {
    const code = await createRoom(game);
    const ann = await join<{ screens: number }>(game, code, "Ann");
    const tv = await connect(`/api/${game}/rooms/${code}/ws?screen=1`);
    await ann.state((r) => r.screens === 1);
    return { code, ann, tv };
  }

  it("goes once it stops pinging (switched off), and the phones hear", async () => {
    const { code, ann, tv } = await room();
    await connectedAgo(game, code, SCREEN_SILENT_MS + 1000);
    expect(await runDurableObjectAlarm(roomStub(game, code))).toBe(true);
    expect((await tv.closed).code).toBe(4003);
    await ann.state((r) => r.screens === 0);
  });

  it("stays while it pings", async () => {
    const { code, tv } = await room();
    tv.ws.send("ping");
    await tv.next((m) => (m as unknown) === "pong");
    await connectedAgo(game, code, SCREEN_SILENT_MS + 1000);
    await runDurableObjectAlarm(roomStub(game, code));
    expect(await openScreens(game, code)).toBe(1);
  });

  it("stays just after it connects", async () => {
    const { code } = await room();
    await runDurableObjectAlarm(roomStub(game, code));
    expect(await openScreens(game, code)).toBe(1);
  });
});

describe("nextScreenCheck", () => {
  it("is the next whole check time, however often the room saves", () => {
    const t = 10 * SCREEN_CHECK_MS;
    expect(nextScreenCheck(t)).toBe(t + SCREEN_CHECK_MS);
    expect(nextScreenCheck(t + 1)).toBe(t + SCREEN_CHECK_MS);
    expect(nextScreenCheck(t + SCREEN_CHECK_MS - 1)).toBe(t + SCREEN_CHECK_MS);
  });
});
