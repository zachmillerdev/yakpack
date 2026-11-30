// Ballpark's screens: the home page, creating and joining rooms, a game from the lobby to the final score, and what
// happens when things go wrong. FakeWebSocket plays the room server; the API is faked too (src/test/).
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import userEvent from "@testing-library/user-event";
import { renderApp, location } from "../../test/render";
import { api } from "../../test/api";
import { FakeWebSocket } from "../../test/socket";
import { showOnTv } from "../../test/tv";
import type { PublicPlayer, RoomView } from "./protocol";
import { resolveQuestion } from "./generated";
import { hasScales } from "./scoring";
import type { DailyToday, MyGame } from "../../lib/apiTypes";

const ANN: PublicPlayer = { id: "p1", name: "Ann", isHost: true, connected: true, score: 0, answered: false, color: 0 };
const BOB: PublicPlayer = { id: "p2", name: "Bob", isHost: false, connected: true, score: 0, answered: false, color: 1 };
const alaska = resolveQuestion("alaska-population")!;
const country = resolveQuestion("country-pop:50")!;

function view(over: Partial<RoomView> = {}): RoomView {
  return {
    code: "KQTR",
    phase: "lobby",
    settings: { rounds: 5, timer: 0 },
    players: [ANN, BOB],
    round: 0,
    totalRounds: 5,
    question: null,
    deadline: null,
    yourGuess: null,
    yourPick: null,
    reveal: null,
    gameId: null,
    daily: null,
    screens: 0,
    ...over,
  };
}
const asQuestion = (q = alaska) => ({
  id: q.id,
  prompt: q.prompt,
  unit: q.unit,
  countLabel: q.countLabel,
  pick: q.pick,
  scales: hasScales(q),
});

/** The room's socket, once the app has opened it, accepted and welcomed as `you`. */
async function inRoom(room: RoomView = view(), you = "p1"): Promise<FakeWebSocket> {
  await waitFor(() => expect(FakeWebSocket.all.length).toBeGreaterThan(0));
  const ws = FakeWebSocket.last();
  ws.accept();
  ws.receive({ type: "welcome", playerId: you, token: "tok" });
  ws.receive({ type: "state", room, you });
  return ws;
}

describe("the home page", () => {
  it("creates a room without a name too (the room gives one)", async () => {
    api({ "POST /api/ballpark/rooms": { code: "KQTR" } });
    const { user } = renderApp("/ballpark");
    await user.click(screen.getByRole("button", { name: "Create a room" }));
    expect((await inRoom()).params.get("name")).toBe("");
    expect(localStorage.getItem("ballpark:name")).toBeNull();
  });

  it("creates a room and goes into it", async () => {
    api({ "POST /api/ballpark/rooms": { code: "KQTR" } });
    const { user } = renderApp("/ballpark");
    await user.type(screen.getByLabelText("Your name"), "Ann");
    await user.click(screen.getByRole("button", { name: "Create a room" }));
    const ws = await inRoom();
    expect(location.current).toBe("/ballpark?room=KQTR");
    expect(ws.path).toBe("/api/ballpark/rooms/KQTR/ws");
    expect(ws.params.get("name")).toBe("Ann");
    expect(localStorage.getItem("ballpark:name")).toBe('"Ann"');
  });

  it("says when rooms can't be created", async () => {
    api({ "POST /api/ballpark/rooms": new Response("", { status: 429 }) });
    const { user } = renderApp("/ballpark");
    await user.type(screen.getByLabelText("Your name"), "Ann{Enter}");
    expect(await screen.findByRole("alert")).toHaveTextContent("several rooms in the last minute");
  });

  it("joins a room by its code, and checks the code first", async () => {
    const { user } = renderApp("/ballpark");
    await user.type(screen.getByLabelText("Your name"), "Bob");
    await user.type(screen.getByLabelText("Join with a code"), "kq");
    await user.click(screen.getByRole("button", { name: "Join" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Room codes are 4 letters");
    await user.type(screen.getByLabelText("Join with a code"), "tr");
    expect(screen.getByLabelText("Join with a code")).toHaveValue("KQTR");
    await user.click(screen.getByRole("button", { name: "Join" }));
    const ws = await inRoom(view(), "p2");
    expect(ws.path).toBe("/api/ballpark/rooms/KQTR/ws");
  });

  it("goes straight into an invite link's room, under a name saved from before or none", async () => {
    localStorage.setItem("ballpark:name", '"Ann"');
    const first = renderApp("/ballpark?room=KQTR");
    expect((await inRoom()).params.get("name")).toBe("Ann");
    first.unmount();

    localStorage.removeItem("ballpark:name");
    renderApp("/ballpark?room=abcd");
    const ws = await inRoom(view({ code: "ABCD" }), "p2");
    expect(ws.path).toBe("/api/ballpark/rooms/ABCD/ws");
    expect(ws.params.get("name")).toBe("");
  });
});

it("explains how to play", async () => {
  const { user } = renderApp("/ballpark");
  await user.click(screen.getByRole("button", { name: "How to play" }));
  expect(within(screen.getByRole("dialog")).getByText(/Each guess is an at-bat/)).toBeInTheDocument();
  await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Got it" }));
  expect(screen.queryByRole("dialog")).toBeNull();
});

describe("the Daily card", () => {
  const today: DailyToday = {
    day: "2026-11-16",
    number: 12,
    nextAt: Date.now() + 3 * 3600_000 + 5 * 60_000,
    players: 1234,
    play: null,
    streak: 0,
  };

  it("offers today's Daily", async () => {
    api({ "GET /api/ballpark/daily": today });
    const { user } = renderApp("/ballpark");
    const play = await screen.findByRole("link", { name: "Play" });
    expect(screen.getByText("Daily lineup #12")).toBeInTheDocument();
    expect(screen.getByText("1,234 played")).toBeInTheDocument();
    await user.click(play);
    expect(location.current).toBe("/ballpark/daily/2026-11-16");
  });

  it("shows your score, Top %, streak and the time to the next one once you've played", async () => {
    api({ "GET /api/ballpark/daily": { ...today, play: { total: 640, finished: true, top: 12 }, streak: 4 } });
    renderApp("/ballpark");
    expect(await screen.findByText("640")).toBeInTheDocument();
    expect(screen.getByText("Lineup #12 · Done")).toBeInTheDocument();
    expect(screen.getByText(/Top 12%/)).toBeInTheDocument();
    expect(screen.getByText(/🔥 4-day streak/)).toBeInTheDocument();
    expect(screen.getByText("Next lineup in 3h 5m")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "See results" })).toHaveAttribute("href", "/ballpark/daily/2026-11-16");
  });

  it("offers to keep playing a Daily you've started", async () => {
    api({ "GET /api/ballpark/daily": { ...today, play: { total: null, finished: false, top: null } } });
    renderApp("/ballpark");
    expect(await screen.findByRole("link", { name: "Keep playing" })).toBeInTheDocument();
  });

  it("says when it can't load", async () => {
    api({ "GET /api/ballpark/daily": new Response("", { status: 500 }) });
    renderApp("/ballpark");
    expect(await screen.findByText("Couldn't load today's lineup. Try again in a moment.")).toBeInTheDocument();
  });
});

describe("recent games", () => {
  const game = (n: number, over: Partial<MyGame> = {}): MyGame => ({
    id: `g${n}`,
    gameType: "ballpark",
    settings: { rounds: 10, timer: 30 },
    finishedAt: Date.now() - n * 86_400_000,
    score: 400 + n,
    place: 1,
    playerCount: 1,
    topPercent: null,
    ...over,
  });

  it("lists your last few games, with a link to them all", async () => {
    api({
      "GET /api/me/games": [
        game(1, { place: 2, playerCount: 4 }),
        game(2, { settings: { rounds: 10, timer: 30, mode: "daily", day: "2026-11-14", number: 7 }, topPercent: 27 }),
        game(3, { playerCount: 2 }),
        game(4),
      ],
    });
    renderApp("/ballpark");
    const recent = (await screen.findByRole("heading", { name: "Recent games" })).closest("section")!;
    const rows = within(recent).getAllByRole("link").slice(0, 3);
    expect(rows.map((r) => r.textContent)).toEqual([
      expect.stringMatching(/Friends2nd of 4.*401/),
      expect.stringMatching(/Lineup#7 · Top 27%.*402/),
      expect.stringMatching(/Friends1st of 2.*403/),
    ]);
    expect(rows[1]).toHaveAttribute("href", "/ballpark/daily/2026-11-14");
    expect(rows[0]).toHaveAttribute("href", "/ballpark/results/g1");
    expect(within(recent).getByRole("link", { name: "See all →" })).toHaveAttribute("href", "/ballpark/history");
  });

  it("says games will show up there", async () => {
    api({ "GET /api/me/games": [] });
    renderApp("/ballpark");
    expect(await screen.findByText("No games yet. Games you finish show up here.")).toBeInTheDocument();
  });
});

describe("in a room", () => {
  it("shows the lobby, and lets the host pick settings and start", async () => {
    localStorage.setItem("ballpark:name", '"Ann"');
    const { user } = renderApp("/ballpark?room=KQTR");
    const ws = await inRoom();
    expect(screen.getByText("Players: 2 of 8")).toBeInTheDocument();
    expect(screen.getByText(/\/ballpark\?room=KQTR/)).toBeInTheDocument();
    await user.click(within(screen.getByRole("group", { name: "Number of questions" })).getByRole("button", { name: "10" }));
    await user.click(screen.getByRole("button", { name: "60s" }));
    await user.click(screen.getByRole("button", { name: "Remove Bob" }));
    await user.click(screen.getAllByRole("button", { name: "Start game" })[0]);
    expect(ws.messages).toEqual([
      { type: "settings", settings: { rounds: 10, timer: 0 } },
      { type: "settings", settings: { rounds: 5, timer: 60 } },
      { type: "kick", playerId: "p2" },
      { type: "start" },
    ]);
  });

  it("lets the host switch the room to another game, taking everyone there", async () => {
    localStorage.setItem("ballpark:name", '"Ann"');
    const { user } = renderApp("/ballpark?room=KQTR");
    const ws = await inRoom();
    await user.click(screen.getByRole("button", { name: "Change" }));
    const card = within(screen.getByRole("dialog", { name: "Pick a game" }));
    expect(card.getAllByRole("button")).toEqual(
      ["Close", /^Slice$/, /^Ballpark\s*Playing$/, /^Dibs$/, /^Betcha$/, /^Offside$/].map((name) => card.getByRole("button", { name })),
    );
    await user.click(card.getByRole("button", { name: /Offside/ }));
    expect(ws.messages).toEqual([{ type: "switchGame", game: "offside" }]);
    act(() => ws.receive({ type: "moved", game: "offside", code: "KQTR", by: "Ann" }));
    await waitFor(() => expect(location.current).toBe("/offside?room=KQTR"));
    await waitFor(() => expect(FakeWebSocket.last().path).toBe("/api/offside/rooms/KQTR/ws"));
    expect(FakeWebSocket.last().params.get("name")).toBe("Ann");
  });

  it("shows other players who they're waiting for", async () => {
    localStorage.setItem("ballpark:name", '"Bob"');
    renderApp("/ballpark?room=KQTR");
    await inRoom(view(), "p2");
    expect(screen.getByText("Waiting for Ann to start the game…")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Start game" })).toBeNull();
    expect(screen.getByRole("region", { name: "Game" })).toHaveTextContent("Ballpark");
    expect(screen.queryByRole("button", { name: "Change" })).toBeNull();
    expect(screen.getByRole("button", { name: "10" })).toBeDisabled();
  });

  it("takes a guess, checks it, and locks it in", async () => {
    localStorage.setItem("ballpark:name", '"Ann"');
    const { user } = renderApp("/ballpark?room=KQTR");
    const ws = await inRoom(view({ phase: "question", question: asQuestion() }));
    expect(screen.getByRole("heading", { name: alaska.prompt })).toBeInTheDocument();
    expect(screen.getByText(/Question/)).toHaveTextContent("Question 1 of 5");
    await user.type(screen.getByLabelText("Your guess"), "lots");
    await user.click(screen.getByRole("button", { name: "Lock it in" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Type a number");
    await user.clear(screen.getByLabelText("Your guess"));
    await user.type(screen.getByLabelText("Your guess"), "750");
    await user.click(screen.getByRole("button", { name: "thousand" }));
    expect(screen.getByText("= 750,000 people")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Lock it in" }));
    expect(ws.messages).toEqual([{ type: "guess", value: 750_000 }]);

    ws.receive({
      type: "state",
      you: "p1",
      room: view({ phase: "question", question: asQuestion(), yourGuess: 750_000, players: [{ ...ANN, answered: true }, BOB] }),
    });
    expect(screen.getByText("750,000 people")).toBeInTheDocument();
    expect(screen.getByText("1 of 2")).toBeInTheDocument();
    expect(screen.getByText("Waiting on Bob")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Reveal now" })).toBeNull();
  });

  it("leaves out the scale buttons when the answer is small", async () => {
    localStorage.setItem("ballpark:name", '"Ann"');
    renderApp("/ballpark?room=KQTR");
    await inRoom(view({ phase: "question", question: asQuestion(resolveQuestion("beyonce-grammys")!) }));
    expect(screen.getByLabelText("Your guess")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "thousand" })).toBeNull();
  });

  it("names at most two of the players still guessing, and leaves out anyone who's gone", async () => {
    localStorage.setItem("ballpark:name", '"Ann"');
    renderApp("/ballpark?room=KQTR");
    const more = ["Cy", "Dee", "Eve"].map((name, i) => ({ ...BOB, id: `p${i + 3}`, name, color: i + 2 }));
    const players = [{ ...ANN, answered: true }, BOB, ...more, { ...BOB, id: "p6", name: "Gus", connected: false }];
    await inRoom(view({ phase: "question", question: asQuestion(), yourGuess: 750_000, players }));
    expect(screen.getByText("1 of 5")).toBeInTheDocument();
    expect(screen.getByText("Waiting on Bob, Cy +2")).toBeInTheDocument();
  });

  it("picks from a list for a pick question", async () => {
    localStorage.setItem("ballpark:name", '"Ann"');
    const { user } = renderApp("/ballpark?room=KQTR");
    const ws = await inRoom(view({ phase: "question", question: asQuestion(country) }));
    const box = screen.getByRole("combobox");
    await user.type(box, "Atlantis{Enter}");
    expect(screen.getByRole("alert")).toHaveTextContent("Pick a country from the list.");
    await user.clear(box);
    await user.type(box, "Franc");
    expect(screen.getByRole("listbox")).toBeInTheDocument();
    await user.keyboard("{Enter}");
    expect(box).toHaveValue("France");
    await user.keyboard("{Enter}");
    expect(ws.messages).toEqual([{ type: "guess", pick: "FRA" }]);
  });

  it("picks the option a finger lifts on, even one that moved a little, and keeps the box focused", async () => {
    localStorage.setItem("ballpark:name", '"Ann"');
    const { user } = renderApp("/ballpark?room=KQTR");
    await inRoom(view({ phase: "question", question: asQuestion(country) }));
    const box = screen.getByRole("combobox");
    await user.type(box, "Ma");
    const [first, second] = within(screen.getByRole("listbox")).getAllByRole("option");
    // (No layout here: the point the finger lifts at is wherever elementFromPoint says.)
    const original = document.elementFromPoint;
    document.elementFromPoint = () => second;
    try {
      // Down on one option, up on the next: picks the next, and nothing follows (no mousedown to take the focus).
      fireEvent.touchStart(first, { touches: [{ clientX: 10, clientY: 10 }] });
      const prevented = !fireEvent.touchEnd(first, { changedTouches: [{ clientX: 10, clientY: 40 }] });
      expect(prevented).toBe(true);
      expect(box).toHaveValue(second.textContent);
      expect(box).toHaveFocus();
      expect(screen.queryByRole("listbox")).toBeNull();
      // Lifting off the list does nothing.
      await user.type(box, "{Backspace}");
      const option = within(screen.getByRole("listbox")).getAllByRole("option")[0];
      document.elementFromPoint = () => document.body;
      expect(fireEvent.touchEnd(option, { changedTouches: [{ clientX: 10, clientY: 400 }] })).toBe(true);
      expect(screen.getByRole("listbox")).toBeInTheDocument();
    } finally {
      document.elementFromPoint = original;
    }
  });

  it("shows the countdown when there's a timer", async () => {
    localStorage.setItem("ballpark:name", '"Ann"');
    renderApp("/ballpark?room=KQTR");
    await inRoom(view({ phase: "question", question: asQuestion(), settings: { rounds: 5, timer: 30 }, deadline: Date.now() + 20_000 }));
    expect(screen.getByText(/s left/)).toHaveTextContent(/^(20|19)s left$/);
  });

  it("reveals the answer with everyone's guesses, and the host moves on", async () => {
    localStorage.setItem("ballpark:name", '"Ann"');
    const { user } = renderApp("/ballpark?room=KQTR");
    const ws = await inRoom(
      view({
        phase: "reveal",
        question: asQuestion(),
        players: [
          { ...ANN, score: 90 },
          { ...BOB, score: 0 },
        ],
        reveal: {
          answer: alaska.answer,
          answerText: alaska.answerText,
          explanation: alaska.explanation,
          kind: alaska.kind,
          source: alaska.source,
          results: [
            { playerId: "p1", guess: 750_000, points: 90 },
            { playerId: "p2", guess: null, points: 0 },
          ],
        },
      }),
    );
    // The answer waits for your ball to land.
    expect(screen.getByText("? ? ?")).toBeInTheDocument();
    expect(await screen.findByText(alaska.answerText, {}, { timeout: 3000 })).toBeInTheDocument();
    expect(screen.getByText(alaska.explanation)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: alaska.source.label })).toHaveAttribute("href", alaska.source.url);
    const rows = within(screen.getByRole("table")).getAllByRole("row").slice(1);
    expect(rows.map((r) => r.textContent)).toEqual(["1Ann (you)750,000 people3B+9090/100", "2BobNo answer—K+00/100"]);
    await user.click(screen.getAllByRole("button", { name: "Next question" })[0]);
    expect(ws.messages).toEqual([{ type: "next" }]);
    expect(screen.getAllByRole("button", { name: "Next question" })[0]).toBeDisabled();
  });

  it("shows the final score, and lets the host play again", async () => {
    localStorage.setItem("ballpark:name", '"Ann"');
    const { user } = renderApp("/ballpark?room=KQTR");
    const ws = await inRoom(
      view({
        phase: "finished",
        gameId: "g_1",
        players: [
          { ...ANN, score: 300 },
          { ...BOB, score: 200 },
        ],
      }),
    );
    expect(screen.getByRole("heading", { name: "You win!" })).toBeInTheDocument();
    // The summary is in Your games; the room's results don't link to it.
    expect(screen.queryByRole("link", { name: /Game summary/ })).toBeNull();
    // Play again starts another game with the same settings; Change settings goes back to the lobby.
    await user.click(screen.getByRole("button", { name: "Play again" }));
    await user.click(screen.getByRole("button", { name: "Change settings" }));
    expect(ws.messages).toEqual([{ type: "start" }, { type: "playAgain" }]);
    ws.receive({
      type: "state",
      you: "p1",
      room: view({
        phase: "finished",
        players: [
          { ...ANN, score: 300 },
          { ...BOB, score: 300 },
        ],
      }),
    });
    expect(screen.getByRole("heading", { name: "It's a tie!" })).toBeInTheDocument();
    ws.receive({
      type: "state",
      you: "p1",
      room: view({
        phase: "finished",
        players: [
          { ...ANN, score: 100 },
          { ...BOB, score: 300 },
        ],
      }),
    });
    expect(screen.getByRole("heading", { name: "Bob wins!" })).toBeInTheDocument();
  });

  it("asks you to wait while it reconnects", async () => {
    localStorage.setItem("ballpark:name", '"Ann"');
    renderApp("/ballpark?room=KQTR");
    const ws = await inRoom();
    ws.drop();
    // Only after a moment: most drops are over in a second.
    expect(screen.queryByRole("alertdialog")).toBeNull();
    const dialog = await screen.findByRole("alertdialog", { name: "Reconnecting" }, { timeout: 3000 });
    await userEvent.click(within(dialog).getByRole("button"));
    expect(location.current).toBe("/ballpark");
  });

  it("remembers the room you leave mid-game, to rejoin with one tap", async () => {
    localStorage.setItem("ballpark:name", '"Ann"');
    const { user } = renderApp("/ballpark?room=KQTR");
    const ws = await inRoom(view({ phase: "question", question: asQuestion() }));
    await user.click(screen.getByRole("button", { name: "Leave room" }));
    expect(ws.messages.at(-1)).toEqual({ type: "leave" });
    expect(location.current).toBe("/ballpark");
    expect(screen.getByLabelText("Join with a code")).toHaveValue("KQTR");
  });

  it.each([
    ["kicked", "The host removed you from the room."],
    ["no_room", "There's no room with that code"],
  ])("goes back home when refused (%s), saying why", async (error, message) => {
    localStorage.setItem("ballpark:name", '"Ann"');
    renderApp("/ballpark?room=KQTR");
    await waitFor(() => expect(FakeWebSocket.all).toHaveLength(1));
    const ws = FakeWebSocket.last();
    ws.accept();
    ws.receive({ type: "error", error });
    expect(await screen.findByRole("alert")).toHaveTextContent(message);
    expect(screen.getByRole("heading", { name: "Start a game" })).toBeInTheDocument();
  });

  it("copies the room's link", async () => {
    localStorage.setItem("ballpark:name", '"Ann"');
    const { user } = renderApp("/ballpark?room=KQTR");
    await inRoom();
    await user.click(screen.getByRole("button", { name: "Copy link" }));
    expect(await navigator.clipboard.readText()).toMatch(/\/ballpark\?room=KQTR$/);
    expect(screen.getByRole("button", { name: "Copied" })).toBeInTheDocument();
  });

  it("turns sound off and on", async () => {
    localStorage.setItem("ballpark:name", '"Ann"');
    const { user } = renderApp("/ballpark?room=KQTR");
    await inRoom();
    await user.click(screen.getByRole("button", { name: "Turn sound off" }));
    expect(screen.getByRole("button", { name: "Turn sound on" })).toHaveAttribute("aria-pressed", "false");
    await user.click(screen.getByRole("button", { name: "Turn sound on" }));
    expect(screen.getByRole("button", { name: "Turn sound off" })).toBeInTheDocument();
  });
});

it("plays to the end of a game without errors as the server moves it on", async () => {
  localStorage.setItem("ballpark:name", '"Ann"');
  renderApp("/ballpark?room=KQTR");
  const ws = await inRoom();
  for (let round = 0; round < 5; round++) {
    act(() => ws.receive({ type: "state", you: "p1", room: view({ phase: "question", round, question: asQuestion() }) }));
    expect(screen.getByText(/Question/)).toHaveTextContent(`Question ${round + 1} of 5`);
  }
  ws.receive({ type: "state", you: "p1", room: view({ phase: "finished", players: [{ ...ANN, score: 450 }, BOB] }) });
  expect(screen.getByText("Final standings")).toBeInTheDocument();
});

describe("a Daily room", () => {
  const day = "2026-11-16";
  const dailyView = (over: Partial<RoomView> = {}) =>
    view({
      code: "DAY",
      players: [{ ...ANN, name: "You" }],
      settings: { rounds: 10, timer: 30 },
      totalRounds: 10,
      daily: { day, number: 4, saved: false },
      ...over,
    });
  const reveal = (points: number) => ({
    answer: alaska.answer,
    answerText: alaska.answerText,
    explanation: alaska.explanation,
    kind: alaska.kind,
    source: alaska.source,
    results: [{ playerId: "p1", guess: 737_000, points }],
  });

  it("shows the Daily's number, no scoreboard, and leaves without forgetting your place", async () => {
    api({ [`GET /api/ballpark/daily/${day}/results`]: { status: "in_progress", day, number: 4 } });
    const { user } = renderApp(`/ballpark/daily/${day}`);
    const ws = await inRoom(dailyView({ phase: "question", question: asQuestion(), deadline: Date.now() + 30_000 }));
    expect(ws.path).toBe(`/api/ballpark/daily/${day}/ws`);
    expect(screen.getByText("#4")).toBeInTheDocument();
    expect(screen.queryByText("Scoreboard")).toBeNull();
    await user.click(screen.getByRole("button", { name: "Leave" }));
    expect(ws.messages.at(-1)).toEqual({ type: "leave" });
    expect(location.current).toBe("/ballpark");
    expect(JSON.parse(localStorage.getItem("ballpark:left") ?? "null")).toBeNull();
  });

  it("celebrates a perfect answer, and ends with your results", async () => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    const drawn: string[] = [];
    HTMLCanvasElement.prototype.getContext = (() =>
      new Proxy(
        {},
        { get: (_, key: string) => (key === "globalAlpha" || key === "fillStyle" ? 1 : () => drawn.push(key)), set: () => true },
      )) as never;
    try {
      let status = "in_progress";
      api({
        [`GET /api/ballpark/daily/${day}/results`]: () => (status === "in_progress" ? { status, day, number: 4 } : { status: "not_found" }),
      });
      const { user } = renderApp(`/ballpark/daily/${day}`);
      const ws = await inRoom(dailyView({ phase: "reveal", round: 9, question: asQuestion(), reveal: reveal(100) }));
      // The celebration waits for the ball to clear the fence.
      expect(screen.queryByText("Home run!")).toBeNull();
      expect(await screen.findByText("Home run!", {}, { timeout: 3000 })).toBeInTheDocument();
      await waitFor(() => expect(drawn).toContain("fillRect"));
      await user.click(screen.getAllByRole("button", { name: "See your results" })[0]);
      expect(ws.messages).toEqual([{ type: "next" }]);
      ws.receive({ type: "state", you: "p1", room: dailyView({ phase: "finished" }) });
      expect(screen.getByText(/Saving your Daily/)).toBeInTheDocument();
      status = "not_found";
      ws.receive({
        type: "state",
        you: "p1",
        room: dailyView({ phase: "finished", daily: { day, number: 4, saved: true }, gameId: "g_d" }),
      });
      expect(await screen.findByText("There's no lineup for that day.")).toBeInTheDocument();
    } finally {
      HTMLCanvasElement.prototype.getContext = getContext;
    }
  });
});

describe("while a game's going", () => {
  it("lets the longest-standing player run things while the host is away", async () => {
    localStorage.setItem("ballpark:name", '"Bob"');
    const { user } = renderApp("/ballpark?room=KQTR");
    const ws = await inRoom(
      view({
        players: [
          { ...ANN, isHost: false, connected: false },
          { ...BOB, isHost: true },
        ],
      }),
      "p2",
    );
    await user.click(screen.getAllByRole("button", { name: "Start game" })[0]);
    expect(ws.messages).toEqual([{ type: "start" }]);
  });

  it("tells other players the host will move on", async () => {
    localStorage.setItem("ballpark:name", '"Bob"');
    renderApp("/ballpark?room=KQTR");
    await inRoom(
      view({
        phase: "reveal",
        question: asQuestion(),
        reveal: { answer: 1, answerText: "One", explanation: "Because.", kind: alaska.kind, source: alaska.source, results: [] },
      }),
      "p2",
    );
    expect(screen.getByText("Waiting for Ann to continue…")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Next question" })).toBeNull();
  });

  it("plays sounds as the game moves on (when sound is on)", async () => {
    localStorage.setItem("ballpark:name", '"Ann"');
    renderApp("/ballpark?room=KQTR");
    const ws = await inRoom(view({ players: [ANN] }));
    const states: Partial<RoomView>[] = [
      { players: [ANN, BOB] },
      { phase: "question", question: asQuestion(), players: [ANN, BOB] },
      { phase: "question", question: asQuestion(), yourGuess: 5, players: [ANN, BOB] },
      ...[0, 50, 90].map((points) => ({
        phase: "reveal" as const,
        question: asQuestion(),
        reveal: {
          answer: 1,
          answerText: "One",
          explanation: "",
          kind: alaska.kind,
          source: alaska.source,
          results: [{ playerId: "p1", guess: points ? 5 : null, points }],
        },
      })),
      { phase: "question", round: 1, question: asQuestion() },
      { phase: "finished", players: [{ ...ANN, score: 10 }, BOB] },
    ];
    for (const s of states) {
      ws.receive({ type: "state", you: "p1", room: view(s) });
      if (s.phase === "reveal") ws.receive({ type: "state", you: "p1", room: view({ phase: "question", question: asQuestion() }) });
    }
    expect(screen.getByText("Final standings")).toBeInTheDocument();
  });
});

describe("on a TV", () => {
  /** The /tv page showing a new Ballpark room, KQTR. */
  async function onTv(): Promise<FakeWebSocket> {
    const { ws } = await showOnTv("ballpark");
    expect(FakeWebSocket.all).toHaveLength(1);
    expect(ws.params.get("screen")).toBe("1");
    return ws;
  }

  it("shows the lobby, who's locked in, then the answer lighting up over the scoreboard, and the winner", async () => {
    const ws = await onTv();
    act(() => ws.receive({ type: "state", you: "", room: view({ screens: 1 }) }));
    expect(screen.getByRole("heading", { name: "Join on your phone" })).toBeInTheDocument();
    expect(within(screen.getByRole("list", { name: "Players" })).getByText("Ann")).toBeInTheDocument();
    expect(screen.getByText(/Waiting for Ann to start · 5 questions · no time limit/)).toBeInTheDocument();

    const asked = view({ phase: "question", question: asQuestion(), players: [{ ...ANN, answered: true }, BOB], screens: 1 });
    act(() => ws.receive({ type: "state", you: "", room: asked }));
    expect(screen.getByRole("heading", { name: alaska.prompt })).toBeInTheDocument();
    expect(screen.getByText("1 of 2 locked in")).toBeInTheDocument();

    const revealed = view({
      phase: "reveal",
      question: asQuestion(),
      players: [ANN, { ...BOB, score: 90 }],
      screens: 1,
      reveal: {
        answer: alaska.answer,
        answerText: alaska.answerText,
        explanation: alaska.explanation,
        kind: alaska.kind,
        source: alaska.source,
        results: [
          { playerId: "p1", guess: null, points: 0 },
          { playerId: "p2", guess: 750_000, points: 90 },
        ],
      },
    });
    act(() => ws.receive({ type: "state", you: "", room: revealed }));
    expect(screen.getByText("? ? ?")).toBeInTheDocument();
    expect(await screen.findByText(alaska.answerText, {}, { timeout: 3000 })).toBeInTheDocument();
    // Why, and where it's from, with the scores.
    expect(screen.getByText(alaska.explanation)).toBeInTheDocument();
    expect(screen.getByText(`Source: ${alaska.source.label}`)).toBeInTheDocument();
    const rows = screen.getAllByRole("row").slice(1);
    // Ranked by total: Bob first.
    expect(rows.map((r) => r.textContent)).toEqual([
      expect.stringMatching(/^1Bob.*3B\+9090$/),
      expect.stringMatching(/^2AnnNo answerK\+00$/),
    ]);

    act(() => ws.receive({ type: "state", you: "", room: view({ phase: "finished", players: [ANN, { ...BOB, score: 90 }], screens: 1 }) }));
    expect(screen.getByRole("heading", { name: "Bob wins! 🎉" })).toBeInTheDocument();
    expect(screen.getByText("Waiting for Ann to start the next game…")).toBeInTheDocument();
  });

  it("can leave, back to entering a code, and the room carries on without it", async () => {
    const ws = await onTv();
    act(() => ws.receive({ type: "state", you: "", room: view({ screens: 1 }) }));
    await userEvent.click(screen.getByRole("button", { name: "Leave" }));
    // Back to the games, where the remote's first arrow goes to Ballpark (the room's game).
    expect(screen.getByRole("button", { name: "Ballpark" })).toHaveAttribute("data-arrow-start");
    expect(screen.getByRole("button", { name: "Slice" })).not.toHaveAttribute("data-arrow-start");
    expect(ws.readyState).toBe(FakeWebSocket.CLOSED);
    // Nothing was sent: closing is how the room hears it's gone.
    expect(ws.messages).toEqual([]);
  });

  it("tells the host when the TV has gone", async () => {
    localStorage.setItem("ballpark:name", '"Ann"');
    renderApp("/ballpark?room=KQTR");
    const ws = await inRoom(view({ screens: 1 }));
    expect(screen.getByText("TV connected")).toBeInTheDocument();
    act(() => ws.receive({ type: "state", you: "p1", room: view({ screens: 0 }) }));
    expect(screen.queryByText("TV connected")).toBeNull();
  });

  it("tells the host's phone when a TV's connected, and lets the host disconnect it", async () => {
    localStorage.setItem("ballpark:name", '"Ann"');
    const { user } = renderApp("/ballpark?room=KQTR");
    const ws = await inRoom();
    expect(screen.queryByText("TV connected")).toBeNull();
    act(() => ws.receive({ type: "state", you: "p1", room: view({ screens: 1 }) }));
    expect(screen.getByText("TV connected")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Disconnect TV" }));
    expect(ws.messages).toEqual([{ type: "dropScreens" }]);
  });
});
