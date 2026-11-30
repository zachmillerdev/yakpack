// Betcha's screens: the lobby, then a face-off's steps on a phone (bidding, betting, the 3-2-1, naming them, judging,
// the result) and on a TV.
import { act, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderApp } from "../../test/render";
import { FakeWebSocket } from "../../test/socket";
import { showOnTv } from "../../test/tv";
import type { Faceoff, FaceoffResult, RoomView } from "./protocol";
import { ENDING_MS, TV_RESULT_MS } from "./settings";
import { play } from "../../lib/sound";

vi.mock("../../lib/sound", async (original) => ({
  ...(await original<typeof import("../../lib/sound")>()),
  play: vi.fn<typeof import("../../lib/sound").play>(),
}));

const stats = { score: 0, proved: 0, tried: 0, called: 0, bets: 0 };
const ANN = { id: "p1", name: "Ann", isHost: true, connected: true, color: 0, ...stats };
const BOB = { id: "p2", name: "Bob", isHost: false, connected: true, color: 1, ...stats };
const CY = { id: "p3", name: "Cy", isHost: false, connected: true, color: 2, ...stats };

const faceoff = (over: Partial<Faceoff> = {}): Faceoff => ({
  index: 0,
  count: 3,
  round: 0,
  a: "p1",
  b: "p2",
  category: { id: "countries-b", title: "Countries starting with B", total: 17 },
  turn: "p1",
  bid: null,
  maxBid: 17,
  namer: null,
  caller: null,
  bets: [],
  named: [],
  marks: [],
  judge: null,
  startsAt: null,
  deadline: Date.now() + 10_000,
  endedAt: null,
  result: null,
  ...over,
});

const view = (over: Partial<RoomView> = {}): RoomView => ({
  code: "KQTR",
  phase: "lobby",
  settings: { rounds: 1, minutes: 1 },
  players: [ANN, BOB, CY],
  faceoff: null,
  schedule: [
    { a: "p1", b: "p2" },
    { a: "p3", b: "p1" },
    { a: "p2", b: "p3" },
  ],
  screens: 0,
  revealDone: false,
  ...over,
});

async function inRoom(room: RoomView, you = "p1"): Promise<FakeWebSocket> {
  await waitFor(() => expect(FakeWebSocket.all.length).toBeGreaterThan(0));
  const ws = FakeWebSocket.last();
  ws.accept();
  ws.receive({ type: "welcome", playerId: you, token: "tok" });
  ws.receive({ type: "state", room, you });
  return ws;
}

const show = (ws: FakeWebSocket, room: RoomView, you = "p1") => act(() => ws.receive({ type: "state", room, you }));

const named = (n: number) => ["Brazil", "Belgium", "Bolivia", "Bhutan"].slice(0, n);
const made: FaceoffResult = {
  made: true,
  got: 2,
  winner: "p1",
  bets: [{ playerId: "p3", makes: false, points: -2 }],
  missed: ["Bahamas"],
  early: true,
};

afterEach(() => {
  vi.useRealTimers();
  localStorage.clear();
});

describe("a Betcha room", () => {
  it("needs 2 players to start, and lets the host pick the rounds and time", async () => {
    localStorage.setItem("ballpark:name", JSON.stringify("Ann"));
    const { user } = renderApp("/betcha?room=KQTR");
    expect(document.title).toBe("Betcha · Yak Pack");
    const ws = await inRoom(view({ players: [ANN] }));
    expect(ws.path).toBe("/api/betcha/rooms/KQTR/ws");
    expect(screen.getByRole("button", { name: "Start game" })).toBeDisabled();
    expect(screen.getByText("You need at least 2 players.")).toBeInTheDocument();
    show(ws, view());
    expect(screen.getByText("Players (3/4)")).toBeInTheDocument();
    expect(screen.getByText("Everyone faces everyone once a round.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "3" }));
    await user.click(screen.getByRole("button", { name: "2 min" }));
    await user.click(screen.getByRole("button", { name: "Start game" }));
    expect(ws.messages).toEqual([
      { type: "settings", settings: { rounds: 3, minutes: 1 } },
      { type: "settings", settings: { rounds: 1, minutes: 2 } },
      { type: "start" },
    ]);
  });

  it("shows who's playing, then bids on your turn, then says Prove it", async () => {
    localStorage.setItem("ballpark:name", JSON.stringify("Ann"));
    const { user } = renderApp("/betcha?room=KQTR");
    const ws = await inRoom(view({ phase: "intro", faceoff: faceoff() }));
    expect(screen.getByRole("heading", { name: "Countries starting with B" })).toBeInTheDocument();
    expect(screen.getByText("17 on the list")).toBeInTheDocument();
    expect(screen.getByText("You bid first.")).toBeInTheDocument();

    show(ws, view({ phase: "bidding", faceoff: faceoff() }));
    expect(screen.getByRole("button", { name: "Fewer" })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "More" }));
    await user.click(screen.getByRole("button", { name: "More" }));
    await user.click(screen.getByRole("button", { name: "Betcha I can name 3" }));
    expect(ws.messages.at(-1)).toEqual({ type: "bid", n: 3 });
    // No Prove it with nothing to prove.
    expect(screen.queryByRole("button", { name: /Prove it/ })).toBeNull();

    show(ws, view({ phase: "bidding", faceoff: faceoff({ bid: { by: "p1", n: 3 }, turn: "p2" }) }));
    expect(screen.getByText("Bob is thinking…")).toBeInTheDocument();
    expect(screen.getByText("You say").parentElement).toHaveTextContent("Betcha I can name3");

    show(ws, view({ phase: "bidding", faceoff: faceoff({ bid: { by: "p2", n: 5 }, turn: "p1" }) }));
    // Raising starts just above Bob's bid.
    expect(screen.getByRole("button", { name: "Betcha I can name 6" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Prove it, Bob!" }));
    expect(ws.messages.at(-1)).toEqual({ type: "prove" });
  });

  it("lets a player sitting out bet either way, or not at all", async () => {
    localStorage.setItem("ballpark:name", JSON.stringify("Cy"));
    const { user } = renderApp("/betcha?room=KQTR");
    const betting = faceoff({ bid: { by: "p1", n: 9 }, turn: null, namer: "p1", caller: "p2" });
    const ws = await inRoom(view({ phase: "betting", faceoff: betting }), "p3");
    expect(screen.getByText("“Prove it!”")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Will Ann name 9?" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Betcha Ann doesn't" }));
    expect(ws.messages.at(-1)).toEqual({ type: "bet", makes: false });
    show(ws, view({ phase: "betting", faceoff: { ...betting, bets: [{ playerId: "p3", makes: false }] } }), "p3");
    expect(screen.getByText(/You bet Ann doesn't/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "No bet" })).toBeNull();
  });

  it("counts down 3-2-1, then takes answers and shows what didn't count", async () => {
    localStorage.setItem("ballpark:name", JSON.stringify("Ann"));
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const { user } = renderApp("/betcha?room=KQTR");
    const startsAt = Date.now() + 3000;
    const naming = faceoff({ bid: { by: "p1", n: 3 }, turn: null, namer: "p1", caller: "p2", startsAt, deadline: startsAt + 60_000 });
    const ws = await inRoom(view({ phase: "naming", faceoff: naming }));
    expect(screen.getByText("3")).toBeInTheDocument();
    expect(screen.queryByRole("textbox")).toBeNull();
    act(() => vi.advanceTimersByTime(1100));
    expect(screen.getByText("2")).toBeInTheDocument();
    act(() => vi.advanceTimersByTime(2100));
    const box = await screen.findByRole("textbox", { name: "Name one" });
    await user.type(box, "brazil{Enter}");
    expect(ws.messages.at(-1)).toEqual({ type: "answer", text: "brazil" });
    show(ws, view({ phase: "naming", faceoff: { ...naming, named: ["Brazil"] } }));
    expect(screen.getByText("Brazil")).toBeInTheDocument();
    // Tapping Enter keeps the box focused, so the keyboard stays up.
    await user.type(box, "belgium");
    await user.click(screen.getByRole("button", { name: "Enter" }));
    expect(ws.messages.at(-1)).toEqual({ type: "answer", text: "belgium" });
    expect(box).toHaveFocus();
    // The newest answer comes first.
    show(ws, view({ phase: "naming", faceoff: { ...naming, named: ["Brazil", "Belgium"], marks: [true, true] } }));
    expect([...document.querySelectorAll("[class*=chips] > span")].map((c) => c.textContent)).toEqual(["✓ Belgium", "✓ Brazil"]);
    act(() => ws.receive({ type: "notice", message: "France isn't on the list" }));
    expect(await screen.findByRole("status")).toHaveTextContent("France isn't on the list");
  });

  it("marks an open category's answers as they're named: sure, waiting on the judge, or ruled out", async () => {
    localStorage.setItem("ballpark:name", JSON.stringify("Ann"));
    renderApp("/betcha?room=KQTR");
    const naming = faceoff({
      category: { id: "open-fruits", title: "Fruits", total: null },
      bid: { by: "p1", n: 4 },
      turn: null,
      namer: "p1",
      caller: "p2",
      named: ["Apple", "Carrot", "Banana", "Sand"],
      marks: [true, null, true, false],
      judge: "p3",
      startsAt: Date.now() - 10,
      deadline: Date.now() + 60_000,
    });
    await inRoom(view({ phase: "naming", faceoff: naming }));
    // Waiting on the judge first, then ruled out, then the ones that count, newest first.
    const chips = [...document.querySelectorAll("[class*=chips] > span")].map((c) => c.textContent);
    expect(chips).toEqual(["Carrot ? (for the judge)", "✗ Sand (ruled out)", "✓ Banana", "✓ Apple"]);
    // Only the sure ones count: 2 of 4, with Carrot's pip waiting.
    expect(document.querySelector("[class*=got]")?.textContent).toBe("2");
    expect(screen.getByText("1 for Cy to check")).toBeInTheDocument();
    const pips = [...document.querySelectorAll("[class*=pips] i")].map((i) => i.className.match(/pip(On|Review)/)?.[0] ?? "");
    expect(pips).toEqual(["pipOn", "pipOn", "pipReview", ""]);
    // Sand doesn't count towards being done.
    expect(screen.queryByRole("button", { name: "I'm done" })).not.toBeInTheDocument();
  });

  it("lets the judge rule on answers while they're named", async () => {
    localStorage.setItem("ballpark:name", JSON.stringify("Cy"));
    const { user } = renderApp("/betcha?room=KQTR");
    const naming = faceoff({
      category: { id: "open-fruits", title: "Fruits", total: null },
      bid: { by: "p1", n: 4 },
      turn: null,
      namer: "p1",
      caller: "p2",
      named: ["Apple", "Carrot"],
      marks: [true, null],
      judge: "p3",
      startsAt: Date.now() - 10,
      deadline: Date.now() + 60_000,
    });
    const ws = await inRoom(view({ phase: "naming", faceoff: naming }), "p3");
    expect(screen.getByText("Rule now, or wait for the end")).toBeInTheDocument();
    expect(screen.queryByText(/to check/)).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Carrot doesn't count" }));
    expect(ws.messages.at(-1)).toEqual({ type: "mark", index: 1, counts: false });
    show(ws, view({ phase: "naming", faceoff: { ...naming, marks: [true, false] } }), "p3");
    expect(screen.queryByText("Rule now, or wait for the end")).not.toBeInTheDocument();
  });

  it("lets the judge mark each answer of an open category, ours already counted", async () => {
    localStorage.setItem("ballpark:name", JSON.stringify("Cy"));
    const { user } = renderApp("/betcha?room=KQTR");
    const judging = faceoff({
      category: { id: "open-fruits", title: "Fruits", total: null },
      bid: { by: "p1", n: 2 },
      namer: "p1",
      caller: "p2",
      named: ["Apple", "Banana", "Carrot"],
      marks: [true, true, null],
      judge: "p3",
      endedAt: Date.now() - ENDING_MS - 10,
      deadline: Date.now() + 60_000,
    });
    const ws = await inRoom(view({ phase: "judging", faceoff: judging }), "p3");
    // The one to decide comes first.
    expect(screen.getAllByRole("listitem")[0]).toHaveTextContent("Carrot");
    expect(screen.getByRole("button", { name: "Apple counts" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "1 left to decide" })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Carrot doesn't count" }));
    expect(ws.messages.at(-1)).toEqual({ type: "mark", index: 2, counts: false });
    show(ws, view({ phase: "judging", faceoff: { ...judging, marks: [true, true, false] } }), "p3");
    expect(screen.getByText(/counted, needs 2/).textContent).toBe("2 counted, needs 2");
    await user.click(screen.getByRole("button", { name: "Done judging" }));
    expect(ws.messages.at(-1)).toEqual({ type: "judged" });
  });

  it("shows everyone else the judge's marks", async () => {
    localStorage.setItem("ballpark:name", JSON.stringify("Ann"));
    renderApp("/betcha?room=KQTR");
    const judging = faceoff({
      category: { id: "open-fruits", title: "Fruits", total: null },
      bid: { by: "p1", n: 2 },
      namer: "p1",
      caller: "p2",
      named: ["Apple", "Carrot"],
      marks: [true, null],
      judge: "p3",
      endedAt: Date.now() - ENDING_MS - 10,
      deadline: Date.now() + 60_000,
    });
    await inRoom(view({ phase: "judging", faceoff: judging }), "p1");
    expect(screen.getByText(/is judging/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /counts/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /Done judging|left to decide/ })).toBeNull();
  });

  it("starts each new screen at the top, but not the race as it ends", async () => {
    localStorage.setItem("ballpark:name", JSON.stringify("Ann"));
    vi.useFakeTimers({ shouldAdvanceTime: true });
    renderApp("/betcha?room=KQTR");
    const ws = await inRoom(view({ phase: "bidding", faceoff: faceoff() }));
    const scrollTo = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
    // Another bid is the same screen.
    show(ws, view({ phase: "bidding", faceoff: faceoff({ bid: { by: "p1", n: 3 }, turn: "p2" }) }));
    expect(scrollTo).not.toHaveBeenCalled();
    const bid = { bid: { by: "p1", n: 2 }, namer: "p1", caller: "p2" };
    show(ws, view({ phase: "naming", faceoff: faceoff({ ...bid, startsAt: Date.now() - 10, deadline: Date.now() + 30_000 }) }));
    expect(scrollTo).toHaveBeenLastCalledWith(0, 0);
    scrollTo.mockClear();
    const ended = faceoff({ ...bid, named: named(2), endedAt: Date.now(), deadline: null, result: made });
    show(ws, view({ phase: "result", faceoff: ended }));
    expect(screen.getByText("Got 'em!")).toBeInTheDocument();
    expect(scrollTo).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(ENDING_MS + 300));
    expect(screen.getByText("Proved it")).toBeInTheDocument();
    expect(scrollTo).toHaveBeenLastCalledWith(0, 0);
  });

  it("says Time's up for a moment, then stamps the result, and the host goes on", async () => {
    localStorage.setItem("ballpark:name", JSON.stringify("Ann"));
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const { user } = renderApp("/betcha?room=KQTR");
    const ended = faceoff({
      bid: { by: "p1", n: 2 },
      namer: "p1",
      caller: "p2",
      named: named(2),
      endedAt: Date.now(),
      deadline: null,
      result: made,
      bets: [{ playerId: "p3", makes: false }],
    });
    const ws = await inRoom(
      view({ phase: "result", faceoff: ended, players: [{ ...ANN, score: 2 }, BOB, { ...CY, score: -2, bets: -2 }] }),
    );
    // The race stays up, stopped, with the last answer in and the stamp over it.
    expect(screen.getByText("Got 'em!")).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Name one" })).toBeDisabled();
    expect(screen.getByText("Belgium").className).toMatch(/chipLast/);
    expect(screen.getByText("Brazil").className).not.toMatch(/chipLast/);
    act(() => vi.advanceTimersByTime(ENDING_MS + 300));
    expect(screen.getByText("Proved it")).toBeInTheDocument();
    // Everything named stays on the result, the one that did it picked out.
    expect(screen.getByText("Named")).toBeInTheDocument();
    expect(screen.getByText("Belgium").className).toMatch(/chipLast/);
    expect(screen.getByText("Brazil")).toBeInTheDocument();
    expect(screen.getByText("You needed 2 and named 2")).toBeInTheDocument();
    expect(screen.getByText("Cy's bet").closest("li")).toHaveTextContent("−2");
    expect(screen.getByText("Bahamas")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Next: Cy vs Ann" }));
    expect(ws.messages.at(-1)).toEqual({ type: "next" });

    show(ws, view({ phase: "over", faceoff: ended, players: [{ ...ANN, score: 2, proved: 1, tried: 1 }, BOB, CY] }));
    expect(await screen.findByRole("heading", { name: "You win! 🎉" })).toBeInTheDocument();
    expect(screen.getByText("Proved 1 of 1")).toBeInTheDocument();
  });

  it("holds the host's Next for the TV's result, or a while after it should have ended", async () => {
    localStorage.setItem("ballpark:name", JSON.stringify("Ann"));
    vi.useFakeTimers({ shouldAdvanceTime: true });
    renderApp("/betcha?room=KQTR");
    const ended = faceoff({
      bid: { by: "p1", n: 2 },
      namer: "p1",
      caller: "p2",
      named: named(1),
      endedAt: Date.now() - 5000,
      result: { ...made, made: false, got: 1, winner: "p2" },
    });
    const ws = await inRoom(view({ phase: "result", faceoff: ended, screens: 1 }));
    expect(screen.getByText("All talk")).toBeInTheDocument();
    expect(screen.getByText("You needed 2 and named 1. Bob called it!")).toBeInTheDocument();
    const next = screen.getByRole("button", { name: "Next: Cy vs Ann" });
    expect(next).toBeDisabled();
    show(ws, view({ phase: "result", faceoff: ended, screens: 1, revealDone: true }));
    expect(next).toBeEnabled();
    show(ws, view({ phase: "result", faceoff: ended, screens: 1 }));
    act(() => vi.advanceTimersByTime(TV_RESULT_MS + 5_100));
    expect(next).toBeEnabled();
  });
});

describe("Betcha on a TV", () => {
  it("shows the lobby, the duel, the race, then the stamp, and tells the room once it's played", async () => {
    // From the start: the race's clock (still showing as it ends) runs on the fake timers too.
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const { ws } = await showOnTv("betcha");
    expect(ws.params.get("screen")).toBe("1");
    act(() => ws.receive({ type: "state", you: "", room: view({ screens: 1 }) }));
    expect(within(screen.getByRole("list", { name: "Players" })).getByText("Cy")).toBeInTheDocument();
    expect(screen.getByText(/Waiting for Ann to start · 1 round · 1 min to name them/)).toBeInTheDocument();

    act(() =>
      ws.receive({ type: "state", you: "", room: view({ phase: "bidding", faceoff: faceoff({ bid: { by: "p2", n: 7 }, turn: "p1" }) }) }),
    );
    expect(screen.getByText(/Cy: get your bets ready/)).toBeInTheDocument();
    expect(screen.getByText("7")).toBeInTheDocument();

    const naming = faceoff({
      bid: { by: "p1", n: 3 },
      namer: "p1",
      caller: "p2",
      startsAt: Date.now() - 10,
      deadline: Date.now() + 30_000,
      named: named(2),
    });
    act(() => ws.receive({ type: "state", you: "", room: view({ phase: "naming", faceoff: naming }) }));
    expect(screen.getByText("Belgium")).toBeInTheDocument();
    expect(screen.getByText("of 3")).toBeInTheDocument();

    const ended = { ...naming, named: named(3), endedAt: Date.now(), deadline: null, result: { ...made, got: 3 } };
    act(() => ws.receive({ type: "state", you: "", room: view({ phase: "result", faceoff: ended }) }));
    expect(screen.getByText("Got 'em!")).toBeInTheDocument();
    // The stamp's sound waits for the stamp.
    const proved = () => vi.mocked(play).mock.calls.filter(([name]) => name === "provedIt").length;
    expect(proved()).toBe(0);
    act(() => vi.advanceTimersByTime(ENDING_MS + 50));
    expect(proved()).toBe(1);
    // The race stays up, stamped "Got 'em!", until the clock's next tick.
    expect(screen.getByText("Got 'em!")).toBeInTheDocument();
    act(() => vi.advanceTimersByTime(250));
    act(() => vi.advanceTimersByTime(TV_RESULT_MS - ENDING_MS - 500));
    expect(screen.getByText("Proved it")).toBeInTheDocument();
    expect(ws.messages).toEqual([]);
    act(() => vi.advanceTimersByTime(400));
    expect(ws.messages).toEqual([{ type: "revealDone" }]);
  });

  it("shows the newest answers first, and how many more when they don't all fit", async () => {
    // Pretend the answers' box holds 3 chips.
    const isBox = (el: HTMLElement) => el.className.includes("answerChips");
    vi.spyOn(HTMLElement.prototype, "scrollHeight", "get").mockImplementation(function (this: HTMLElement) {
      return isBox(this) ? this.children.length * 40 : 0;
    });
    vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockImplementation(function (this: HTMLElement) {
      return isBox(this) ? 120 : 0;
    });
    const { ws } = await showOnTv("betcha");
    const naming = faceoff({
      bid: { by: "p1", n: 6 },
      namer: "p1",
      caller: "p2",
      startsAt: Date.now() - 10,
      deadline: Date.now() + 30_000,
      named: named(2),
    });
    const chips = () => [...document.querySelectorAll("[class*=answerChips] > span")].map((c) => c.textContent);
    // Two named and room for one empty slot (the other three give way, with no "more": nothing's hidden).
    act(() => ws.receive({ type: "state", you: "", room: view({ phase: "naming", faceoff: naming }) }));
    expect(chips()).toEqual(["Belgium", "Brazil", "·"]);
    act(() => ws.receive({ type: "state", you: "", room: view({ phase: "naming", faceoff: { ...naming, named: named(4) } }) }));
    expect(chips()).toEqual(["Bhutan", "Bolivia", "+2 more"]);
  });
});
