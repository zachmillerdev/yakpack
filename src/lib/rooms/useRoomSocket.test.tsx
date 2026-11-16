// The browser's room connection (useRoomSocket.ts): connecting, reconnecting, the heartbeat, taps made while offline,
// errors and leaving. Fake timers stand in for the clock; FakeWebSocket plays the room server.
import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useNow, useRoomSocket } from "./useRoomSocket";
import { ticketStore } from "./tickets";
import { FakeWebSocket } from "../../test/socket";

interface View {
  screen: string;
}
const tickets = ticketStore("test:rooms");

function connect(code = "KQTR", name = "Ann") {
  return renderHook(
    ({ code, name }) =>
      useRoomSocket<View, { type: string }, string>({
        code,
        name,
        path: `/api/test/rooms/${code}/ws`,
        tickets,
        screenKey: (r) => r.screen,
      }),
    {
      initialProps: { code, name },
    },
  );
}

/** Let promises settle and run any timers due within `ms`. */
const wait = (ms = 0) => act(() => vi.advanceTimersByTimeAsync(ms));

/** Open the latest socket and send it a state, as a room server would after joining. */
function joinAs(ws: FakeWebSocket, screen = "lobby:0", you = "p1") {
  ws.accept();
  ws.receive({ type: "welcome", playerId: you, token: "secret" });
  ws.receive({ type: "state", room: { screen }, you });
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("connecting", () => {
  it("gets a session first, then joins with the name, and keeps the room's state", async () => {
    const { result } = connect();
    expect(result.current.status).toBe("connecting");
    expect(FakeWebSocket.all).toHaveLength(0);
    await wait();
    const ws = FakeWebSocket.last();
    expect(ws.url).toBe("ws://localhost:3000/api/test/rooms/KQTR/ws?name=Ann&token=");
    joinAs(ws);
    expect(result.current).toMatchObject({ status: "open", room: { screen: "lobby:0" }, you: "p1", error: null });
    expect(tickets.load("KQTR")).toEqual({ name: "Ann", token: "secret" });
  });

  it("reconnects with the saved ticket, under the name it joined with", async () => {
    tickets.save("KQTR", { name: "Annie", token: "t0" });
    connect("KQTR", "Someone else");
    await wait();
    expect(FakeWebSocket.last().params.get("name")).toBe("Annie");
    expect(FakeWebSocket.last().params.get("token")).toBe("t0");
  });

  it("shows notices, and ignores pongs and anything it can't read", async () => {
    const { result } = connect();
    await wait();
    const ws = FakeWebSocket.last();
    joinAs(ws);
    ws.receive("pong");
    ws.receive("{not json");
    ws.receive({ type: "notice", message: "Already taken" });
    expect(result.current.notice).toMatchObject({ message: "Already taken" });
    expect(result.current.status).toBe("open");
  });
});

describe("dropped connections", () => {
  it("tries again, waiting longer each time, up to 10 seconds", async () => {
    const { result } = connect();
    await wait();
    joinAs(FakeWebSocket.last());
    const delays: number[] = [];
    for (let i = 0; i < 5; i++) {
      const before = FakeWebSocket.all.length;
      FakeWebSocket.last().drop();
      expect(result.current.status).toBe("reconnecting");
      let waited = 0;
      while (FakeWebSocket.all.length === before) {
        await wait(500);
        waited += 500;
      }
      delays.push(waited);
    }
    expect(delays).toEqual([1000, 2000, 4000, 8000, 10000]);
    // Back again: the reconnect uses the token from the first welcome.
    expect(FakeWebSocket.last().params.get("token")).toBe("secret");
  });

  it("checks the connection with a ping, and reconnects if no answer comes back", async () => {
    connect();
    await wait();
    const ws = FakeWebSocket.last();
    joinAs(ws);
    await wait(25_000);
    expect(ws.sent.at(-1)).toBe("ping");
    ws.receive("pong");
    await wait(10_000);
    expect(FakeWebSocket.all).toHaveLength(1);
    await wait(15_000);
    expect(ws.sent.at(-1)).toBe("ping");
    await wait(10_000);
    expect(FakeWebSocket.all).toHaveLength(2);
    expect(ws.readyState).toBe(FakeWebSocket.CLOSED);
  });

  it("checks straight away when the page comes back into view or back online", async () => {
    connect();
    await wait();
    const ws = FakeWebSocket.last();
    joinAs(ws);
    act(() => void document.dispatchEvent(new Event("visibilitychange")));
    expect(ws.sent).toEqual(["ping"]);
    act(() => void window.dispatchEvent(new Event("online")));
    expect(ws.sent).toEqual(["ping", "ping"]);
    // A socket that's closed without saying so is replaced at once.
    ws.readyState = FakeWebSocket.CLOSED;
    act(() => void window.dispatchEvent(new Event("online")));
    expect(FakeWebSocket.all).toHaveLength(2);
  });

  it("sends a tap made while offline once it's back, if the room is still on the same screen", async () => {
    const { result } = connect();
    await wait();
    joinAs(FakeWebSocket.last(), "question:0");
    FakeWebSocket.last().drop();
    act(() => result.current.send({ type: "guess" }));
    await wait(1000);
    joinAs(FakeWebSocket.last(), "question:0");
    expect(FakeWebSocket.last().messages).toEqual([{ type: "guess" }]);

    // On another screen by the time it's back: dropped, so it can't answer the wrong question.
    FakeWebSocket.last().drop();
    act(() => result.current.send({ type: "next" }));
    await wait(1000);
    joinAs(FakeWebSocket.last(), "question:1");
    expect(FakeWebSocket.last().messages).toEqual([]);
  });

  it("drops a tap that's too old by the time it's back", async () => {
    const { result } = connect();
    await wait();
    joinAs(FakeWebSocket.last(), "lobby:0");
    FakeWebSocket.last().drop();
    act(() => result.current.send({ type: "start" }));
    for (let i = 0; i < 4; i++) {
      await wait(16_000);
      FakeWebSocket.last().drop();
    }
    await wait(10_000);
    joinAs(FakeWebSocket.last(), "lobby:0");
    expect(FakeWebSocket.last().messages).toEqual([]);
  });
});

describe("errors and leaving", () => {
  it("stops for good when the room refuses, forgetting the ticket", async () => {
    tickets.save("KQTR", { name: "Ann", token: "old" });
    const { result } = connect();
    await wait();
    const ws = FakeWebSocket.last();
    ws.accept();
    ws.receive({ type: "error", error: "name_taken" });
    ws.drop(4000);
    await wait(20_000);
    expect(result.current).toMatchObject({ error: "name_taken", status: "closed" });
    expect(FakeWebSocket.all).toHaveLength(1);
    expect(tickets.load("KQTR")).toBeNull();
  });

  it("says goodbye when leaving, and doesn't reconnect", async () => {
    const { result } = connect();
    await wait();
    const ws = FakeWebSocket.last();
    joinAs(ws);
    act(() => result.current.send({ type: "start" }));
    act(() => result.current.leave());
    expect(ws.messages).toEqual([{ type: "start" }, { type: "leave" }]);
    expect(result.current.status).toBe("closed");
    expect(tickets.load("KQTR")).toBeNull();
    await wait(20_000);
    expect(FakeWebSocket.all).toHaveLength(1);
  });

  it("closes the connection when the page is left, and connects again for a new room", async () => {
    const { rerender, unmount } = connect();
    await wait();
    const first = FakeWebSocket.last();
    joinAs(first);
    rerender({ code: "ABCD", name: "Ann" });
    await wait();
    expect(first.readyState).toBe(FakeWebSocket.CLOSED);
    expect(FakeWebSocket.last().path).toBe("/api/test/rooms/ABCD/ws");
    unmount();
    expect(FakeWebSocket.last().readyState).toBe(FakeWebSocket.CLOSED);
  });
});

it("useNow ticks while active", async () => {
  const { result, rerender } = renderHook(({ active }) => useNow(active), { initialProps: { active: true } });
  const start = result.current;
  await wait(1000);
  expect(result.current).toBeGreaterThanOrEqual(start + 1000);
  rerender({ active: false });
  const stopped = result.current;
  await wait(1000);
  expect(result.current).toBe(stopped);
});
