// Slice's screens: the home page, the lobby, taking turns (picking from a list or typing), a category's reveal with
// its votes, the final score, and the Daily pie card. FakeWebSocket plays the room server (src/test/).
import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderApp, location } from "../../test/render";
import { api, calls } from "../../test/api";
import { FakeWebSocket } from "../../test/socket";
import type { PublicAnswer, PublicCategory, PublicPlayer, RoomView } from "./protocol";
import { getCategory, type Category } from "./categories";
import type { DailyToday } from "../../lib/apiTypes";

const ANN: PublicPlayer = { id: "p1", name: "Ann", isHost: true, connected: true, score: 0, color: 0 };
const BOB: PublicPlayer = { id: "p2", name: "Bob", isHost: false, connected: true, score: 0, color: 1 };
const countries = getCategory("populous-countries")!;
const pixar = getCategory("pixar-box-office")!;

const answer = (c: Category, i: number, foundBy?: string): PublicAnswer => ({
  id: c.answers[i].id,
  label: c.answers[i].label,
  valueText: c.answers[i].valueText,
  points: c.answers[i].points,
  foundBy,
});
function category(c: Category, found: PublicAnswer[] = [], reveal = false): PublicCategory {
  return {
    id: c.id,
    title: c.title,
    measure: c.measure,
    note: c.note,
    list: c.list,
    people: !!c.people,
    answers: reveal ? c.answers.map((_, i) => found.find((f) => f.id === c.answers[i].id) ?? answer(c, i)) : found,
    remaining: reveal ? 0 : c.answers.length - found.length,
    source: c.source,
  };
}

function view(over: Partial<RoomView> = {}): RoomView {
  return {
    code: "KQTR",
    phase: "lobby",
    settings: { rounds: 5, timer: 0, lives: 3 },
    players: [ANN, BOB],
    round: 0,
    totalRounds: 5,
    categoryCount: 350,
    category: null,
    order: ["p1", "p2"],
    turn: null,
    deadline: null,
    lives: { p1: 3, p2: 3 },
    wrongIds: [],
    roundPoints: {},
    log: [],
    skipped: null,
    canSkip: false,
    gameId: null,
    daily: null,
    ...over,
  };
}

async function inRoom(room: RoomView = view(), you = "p1"): Promise<FakeWebSocket> {
  await waitFor(() => expect(FakeWebSocket.all.length).toBeGreaterThan(0));
  const ws = FakeWebSocket.last();
  ws.accept();
  ws.receive({ type: "welcome", playerId: you, token: "tok" });
  ws.receive({ type: "state", room, you });
  return ws;
}

describe("the home page", () => {
  it("shows Start a game, and Recent games even before you've finished one", async () => {
    api({ "GET /api/me/games": [] });
    renderApp("/slice");
    expect(await screen.findByRole("heading", { name: "Start a game" })).toBeInTheDocument();
    expect(await screen.findByText("No games yet. Games you finish show up here.")).toBeInTheDocument();
  });

  it("creates a room and goes into it", async () => {
    api({ "POST /api/slice/rooms": { code: "KQTR" } });
    const { user } = renderApp("/slice");
    await user.click(screen.getByRole("button", { name: "Create a room" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Enter a name");
    await user.type(screen.getByLabelText("Your name"), "Ann");
    await user.click(screen.getByRole("button", { name: "Create a room" }));
    const ws = await inRoom();
    expect(ws.path).toBe("/api/slice/rooms/KQTR/ws");
    expect(location.current).toBe("/slice?room=KQTR");
  });

  it("says when rooms can't be created, and checks a code before joining", async () => {
    api({ "POST /api/slice/rooms": new Response("", { status: 500 }) });
    const { user } = renderApp("/slice");
    await user.type(screen.getByLabelText("Your name"), "Ann{Enter}");
    expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't create a room right now");
    await user.type(screen.getByLabelText("Or join with a code"), "AB");
    await user.click(screen.getByRole("button", { name: "Join" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Room codes are 4 letters");
    await user.type(screen.getByLabelText("Or join with a code"), "CD");
    await user.click(screen.getByRole("button", { name: "Join" }));
    expect((await inRoom()).path).toBe("/api/slice/rooms/ABCD/ws");
  });

  it("explains how to play", async () => {
    const { user } = renderApp("/slice");
    await user.click(screen.getByRole("button", { name: "How to play" }));
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Got it" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    // On wide screens it closes with ✕ too.
    await user.click(screen.getByRole("button", { name: "How to play" }));
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("offers to join a room from an invite link", async () => {
    const { user } = renderApp("/slice?room=KQTR");
    await user.type(screen.getByLabelText("Your name"), "Cat");
    await user.click(screen.getByRole("button", { name: "Join room" }));
    expect((await inRoom(view(), "p2")).params.get("name")).toBe("Cat");
  });
});

describe("the Daily pie card", () => {
  const today: DailyToday = { day: "2026-11-16", number: 30, nextAt: Date.now() + 90 * 60_000, players: 52, play: null, streak: 2 };

  it("offers today's pie", async () => {
    api({ "GET /api/slice/daily": today });
    renderApp("/slice");
    expect(await screen.findByRole("link", { name: "Play" })).toHaveAttribute("href", "/slice/daily/2026-11-16");
    expect(screen.getByText(/52 played/)).toBeInTheDocument();
  });

  it("shows your score once you've played, and shares it", async () => {
    api({
      "GET /api/slice/daily": { ...today, play: { total: 320, finished: true, top: 8 } },
      "GET /api/slice/daily/2026-11-16/results": {
        status: "finished",
        day: "2026-11-16",
        number: 30,
        total: 320,
        counts: [[320, 1]],
        items: [{ id: "x", title: "X", score: 70, counts: [[70, 1]] }],
        gameId: null,
      },
    });
    const { user } = renderApp("/slice");
    expect(await screen.findByText("Daily pie #30 · Done")).toBeInTheDocument();
    expect(screen.getByText("Next pie in 1h 30m")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Share" }));
    expect(await screen.findByRole("button", { name: "Copied!" })).toBeInTheDocument();
  });

  it("offers to keep playing, or says it can't load", async () => {
    api({ "GET /api/slice/daily": { ...today, play: { total: null, finished: false, top: null } } });
    const first = renderApp("/slice");
    expect(await screen.findByRole("link", { name: "Keep playing" })).toBeInTheDocument();
    first.unmount();
    api({ "GET /api/slice/daily": new Response("", { status: 500 }) });
    renderApp("/slice");
    expect(await screen.findByText("Couldn't load today's pie. Try again in a moment.")).toBeInTheDocument();
  });
});

describe("in a room", () => {
  it("shows the lobby, and lets the host pick settings, remove players and start", async () => {
    localStorage.setItem("ballpark:name", '"Ann"');
    const { user } = renderApp("/slice?room=KQTR");
    const ws = await inRoom();
    expect(screen.getByRole("heading", { name: "Players 2 of 8" })).toBeInTheDocument();
    // The link to share, copied on a computer (phones open the share sheet instead).
    await user.click(screen.getByRole("button", { name: "Share link" }));
    expect(await screen.findByRole("button", { name: "Link copied" })).toBeInTheDocument();
    expect(await navigator.clipboard.readText()).toBe(`${window.location.origin}/slice?room=KQTR`);
    await user.click(within(screen.getByRole("group", { name: "Number of categories" })).getByRole("button", { name: "10" }));
    await user.click(within(screen.getByRole("group", { name: "Hearts per category" })).getByRole("button", { name: "1" }));
    await user.click(screen.getByRole("button", { name: "45s" }));
    await user.click(screen.getByRole("button", { name: "Remove" }));
    await user.click(screen.getAllByRole("button", { name: "Start game" })[0]);
    expect(ws.messages).toEqual([
      { type: "settings", settings: { rounds: 10, timer: 0, lives: 3 } },
      { type: "settings", settings: { rounds: 5, timer: 0, lives: 1 } },
      { type: "settings", settings: { rounds: 5, timer: 45, lives: 3 } },
      { type: "kick", playerId: "p2" },
      { type: "start" },
    ]);
  });

  it("says longer games are coming when there aren't enough categories", async () => {
    localStorage.setItem("ballpark:name", '"Bob"');
    renderApp("/slice?room=KQTR");
    await inRoom(view({ categoryCount: 8 }), "p2");
    expect(screen.getByText("8 categories so far, so longer games are coming soon.")).toBeInTheDocument();
    expect(screen.getByText("Waiting for Ann to start the game…")).toBeInTheDocument();
  });

  it("picks an answer from the list on your turn, refusing ones already taken or tried", async () => {
    localStorage.setItem("ballpark:name", '"Ann"');
    const { user } = renderApp("/slice?room=KQTR");
    const found = [answer(countries, 0, "p2")];
    const ws = await inRoom(view({ phase: "turns", category: category(countries, found), turn: "p1", wrongIds: ["FRA"], canSkip: true }));
    expect(screen.getByRole("heading", { name: countries.title })).toBeInTheDocument();
    // On phones: the found answers, how many are left, and the wrong guesses on their own line.
    expect(screen.getByText(`${countries.answers.length - 1} more to find`)).toBeInTheDocument();
    const box = screen.getByRole("combobox");
    await user.type(box, "India{Enter}");
    expect(screen.getByRole("alert")).toHaveTextContent("India is already taken. Try another.");
    await user.clear(box);
    await user.type(box, "France{Enter}");
    expect(screen.getByRole("alert")).toHaveTextContent("France was already guessed, and it's not on the list.");
    await user.clear(box);
    await user.type(box, "China{Enter}");
    expect(ws.messages).toEqual([{ type: "guess", pick: "CHN" }]);
    await user.click(screen.getByRole("button", { name: "New category" }));
    expect(ws.messages.at(-1)).toEqual({ type: "skip" });
  });

  it("types an answer for a category without a list", async () => {
    localStorage.setItem("ballpark:name", '"Ann"');
    const { user } = renderApp("/slice?room=KQTR");
    const ws = await inRoom(view({ phase: "turns", category: category(pixar, [answer(pixar, 0, "p2")]), turn: "p1" }));
    await user.click(screen.getByRole("button", { name: "Guess" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Type an answer first.");
    await user.type(screen.getByLabelText("Your answer"), `${pixar.answers[0].label}{Enter}`);
    expect(screen.getByRole("alert")).toHaveTextContent("is already taken");
    await user.clear(screen.getByLabelText("Your answer"));
    await user.type(screen.getByLabelText("Your answer"), "  Cars 9  {Enter}");
    expect(ws.messages).toEqual([{ type: "guess", text: "Cars 9" }]);
    // Until the server confirms it has the guess, it says it's sending.
    expect(screen.getByText("Sending…")).toBeInTheDocument();
    ws.receive("pong");
    expect(screen.queryByText("Sending…")).not.toBeInTheDocument();
  });

  it("shows whose turn it is, what just happened, and the server's notices", async () => {
    localStorage.setItem("ballpark:name", '"Ann"');
    renderApp("/slice?room=KQTR");
    const ws = await inRoom(
      view({
        phase: "turns",
        category: category(countries, [answer(countries, 0, "p1")]),
        turn: "p2",
        log: [{ playerId: "p1", result: "right", label: "India", points: countries.answers[0].points }],
        roundPoints: { p1: countries.answers[0].points },
        settings: { rounds: 5, timer: 30, lives: 3 },
        deadline: Date.now() + 25_000,
      }),
    );
    expect(screen.getByText("is guessing…")).toBeInTheDocument();
    // The latest guess pops up as a toast.
    expect(
      screen.getByText((_, el) => el?.tagName === "P" && el.textContent === `You: India +${countries.answers[0].points}`),
    ).toBeInTheDocument();
    ws.receive({
      type: "state",
      you: "p1",
      room: view({
        phase: "turns",
        category: category(countries, [answer(countries, 0, "p1")]),
        turn: "p1",
        lives: { p1: 3, p2: 0 },
        log: [{ playerId: "p2", result: "wrong", label: "Peru", points: 0 }],
      }),
    });
    expect(screen.getByText(/· out/)).toBeInTheDocument();
    ws.receive({ type: "notice", message: "India is already taken. Try another." });
    expect(screen.getByText("India is already taken. Try another.")).toBeInTheDocument();
    ws.receive({
      type: "state",
      you: "p1",
      room: view({
        phase: "turns",
        category: category(countries),
        turn: "p2",
        log: [{ playerId: "p1", result: "timeout", label: "", points: 0 }],
      }),
    });
    expect(screen.getByText(/time's up/)).toBeInTheDocument();
    // The earlier notice was from your turn, so it isn't shown again. One that comes after (a late guess) is.
    expect(screen.queryByText("India is already taken. Try another.")).not.toBeInTheDocument();
    ws.receive({ type: "notice", message: "Too late: your turn had ended." });
    expect(screen.getByText("Too late: your turn had ended.")).toBeInTheDocument();
  });

  it("reveals the whole pie, takes a vote, and the host moves on", async () => {
    localStorage.setItem("ballpark:name", '"Ann"');
    api({ "GET /api/me/votes": {}, "POST /api/votes": { vote: "like" } });
    const { user } = renderApp("/slice?room=KQTR");
    const ws = await inRoom(
      view({
        phase: "reveal",
        category: category(countries, [answer(countries, 0, "p1")], true),
        players: [{ ...ANN, score: 33 }, BOB],
        roundPoints: { p1: 33 },
      }),
    );
    expect(screen.getByRole("heading", { name: countries.title })).toBeInTheDocument();
    for (const a of countries.answers) expect(screen.getAllByText(a.label).length).toBeGreaterThan(0);
    const like = await screen.findByRole("button", { name: "Like this category" });
    await waitFor(() => expect(like).toBeEnabled());
    await user.click(like);
    await waitFor(() => expect(screen.queryByRole("button", { name: "Dislike this category" })).toBeNull());
    expect(calls.find((c) => c.path === "/api/votes")?.body).toEqual({ type: "slice", categoryId: countries.id, vote: "like" });
    await user.click(screen.getAllByRole("button", { name: "Next category" })[0]);
    expect(ws.messages).toEqual([{ type: "next" }]);
  });

  it("shows the winner, and lets the host play again", async () => {
    localStorage.setItem("ballpark:name", '"Ann"');
    const { user } = renderApp("/slice?room=KQTR");
    const ws = await inRoom(
      view({
        phase: "finished",
        gameId: "g_s",
        players: [
          { ...ANN, score: 210 },
          { ...BOB, score: 150 },
        ],
      }),
    );
    expect(screen.getByRole("heading", { name: "You won!" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Game summary →" })).toHaveAttribute("href", "/slice/results/g_s");
    await user.click(screen.getByRole("button", { name: "Play again" }));
    expect(ws.messages).toEqual([{ type: "playAgain" }]);
    ws.receive({
      type: "state",
      you: "p1",
      room: view({
        phase: "finished",
        players: [
          { ...ANN, score: 10 },
          { ...BOB, score: 150 },
        ],
      }),
    });
    expect(screen.getByRole("heading", { name: "Bob wins!" })).toBeInTheDocument();
    ws.receive({ type: "state", you: "p1", room: view({ phase: "finished", players: [{ ...ANN, score: 10 }] }) });
    expect(screen.getByRole("heading", { name: "Game over" })).toBeInTheDocument();
  });

  it("remembers the room you leave mid-game", async () => {
    localStorage.setItem("ballpark:name", '"Ann"');
    const { user } = renderApp("/slice?room=KQTR");
    const ws = await inRoom(view({ phase: "turns", category: category(countries), turn: "p2" }));
    await user.click(screen.getByRole("button", { name: "Leave room" }));
    expect(ws.messages.at(-1)).toEqual({ type: "leave" });
    expect(screen.getByLabelText("Or join with a code")).toHaveValue("KQTR");
  });

  it("goes back home when the name's taken, offering the room again", async () => {
    localStorage.setItem("ballpark:name", '"Ann"');
    renderApp("/slice?room=KQTR");
    await waitFor(() => expect(FakeWebSocket.all).toHaveLength(1));
    FakeWebSocket.last().accept();
    FakeWebSocket.last().receive({ type: "error", error: "name_taken" });
    expect(await screen.findByRole("heading", { name: "Join room KQTR" })).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("already has that name");
  });
});

describe("a daily pie room", () => {
  const day = "2026-11-16";
  const dailyView = (over: Partial<RoomView> = {}) =>
    view({
      code: "PIE",
      players: [{ ...ANN, name: "You", score: 60 }],
      order: ["p1"],
      settings: { rounds: 5, timer: 30, lives: 3 },
      daily: { day, number: 30, saved: false },
      ...over,
    });

  it("shows your points, no scoreboard, and saves at the end", async () => {
    api({ [`GET /api/slice/daily/${day}/results`]: { status: "in_progress", day, number: 30 } });
    renderApp(`/slice/daily/${day}`);
    const ws = await inRoom(dailyView({ phase: "turns", category: category(countries), turn: "p1", deadline: Date.now() + 30_000 }));
    expect(ws.path).toBe(`/api/slice/daily/${day}/ws`);
    expect(screen.getByText("Daily pie")).toBeInTheDocument();
    expect(screen.queryByText("Scoreboard")).toBeNull();
    ws.receive({
      type: "state",
      you: "p1",
      room: dailyView({ phase: "reveal", round: 4, category: category(countries, [], true), roundPoints: { p1: 20 } }),
    });
    expect(screen.getByText("this category")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "See your results" }).length).toBeGreaterThan(0);
    ws.receive({ type: "state", you: "p1", room: dailyView({ phase: "finished" }) });
    expect(screen.getByText(/Saving your pie/)).toBeInTheDocument();
  });
});

it("follows the game through every kind of change without errors (the sounds each one plays)", async () => {
  localStorage.setItem("ballpark:name", '"Ann"');
  renderApp("/slice?room=KQTR");
  const ws = await inRoom(view({ players: [ANN] }));
  const found = [answer(countries, 0, "p1")];
  const states: Partial<RoomView>[] = [
    { players: [ANN, BOB] },
    { phase: "turns", category: category(countries), turn: "p1" },
    {
      phase: "turns",
      category: category(countries, found),
      turn: "p2",
      log: [{ playerId: "p1", result: "right", label: "India", points: 33 }],
    },
    {
      phase: "turns",
      category: category(countries, found),
      turn: "p1",
      lives: { p1: 3, p2: 2 },
      log: [
        { playerId: "p1", result: "right", label: "India", points: 33 },
        { playerId: "p2", result: "wrong", label: "Peru", points: 0 },
      ],
    },
    { phase: "turns", category: category(pixar), turn: "p1", skipped: countries.title },
    {
      phase: "reveal",
      category: category(pixar, [], true),
      lives: { p1: 0, p2: 0 },
      log: [{ playerId: "p1", result: "timeout", label: "", points: 0 }],
    },
    { phase: "turns", round: 1, category: category(countries), turn: "p2" },
    {
      phase: "reveal",
      round: 1,
      category: category(
        countries,
        countries.answers.map((_, i) => answer(countries, i, "p2")),
        true,
      ),
    },
    {
      phase: "finished",
      players: [
        { ...ANN, score: 5 },
        { ...BOB, score: 90 },
      ],
    },
  ];
  for (const s of states) ws.receive({ type: "state", you: "p1", room: view(s) });
  expect(screen.getByRole("heading", { name: "Bob wins!" })).toBeInTheDocument();
});
