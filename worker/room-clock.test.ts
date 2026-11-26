// Every room sends its clock with each state, so a device whose clock is off can still count down with everyone.
import { describe, expect, it } from "vitest";
import { createRoom, join, type Game, type StateMsg } from "./test/rooms";

describe("the server's clock", () => {
  it.each<Game>(["ballpark", "slice", "dibs", "offside", "betcha"])("comes with each %s state", async (game) => {
    const before = Date.now();
    const ann = await join(game, await createRoom(game), "Ann");
    const msg = await ann.next<StateMsg<unknown>>((m) => m.type === "state");
    expect(msg.now).toBeGreaterThanOrEqual(before);
    expect(msg.now).toBeLessThanOrEqual(Date.now());
  });
});
