// Slice's screens: the home page, the lobby, taking turns (picking from a list or typing), a category's reveal with
// its votes, the final score, and the Daily pie card. FakeWebSocket plays the room server (src/test/).
import { act, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { renderApp, location } from "../../test/render";
import { api, calls } from "../../test/api";
import { FakeWebSocket } from "../../test/socket";
import { showOnTv } from "../../test/tv";
import type { PublicAnswer, PublicCategory, PublicPlayer, RoomView } from "./protocol";
import { getCategory, type Category } from "./categories";
import type { DailyToday } from "../../lib/apiTypes";
import { prepare, setMusicLevel, startMusic, stopMusic } from "../../lib/sound";
import { TV_SOUNDS } from "./components/Tv";

// Music: recorded rather than played (sound effects play on the fake audio).
vi.mock("../../lib/sound", async (original) => ({
  ...(await original<typeof import("../../lib/sound")>()),
  prepare: vi.fn<typeof import("../../lib/sound").prepare>(),
  startMusic: vi.fn<typeof import("../../lib/sound").startMusic>(),
  stopMusic: vi.fn<typeof import("../../lib/sound").stopMusic>(),
  setMusicLevel: vi.fn<typeof import("../../lib/sound").setMusicLevel>(),
}));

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
    settings: { rounds: 5, timer: 0, lives: 3, mode: "turns", raceTimer: 90 },
    players: [ANN, BOB],
    round: 0,
    totalRounds: 5,
    categoryCount: 350,
    category: null,
    order: ["p1", "p2"],
    turn: null,
    deadline: null,
    startsAt: null,
    lives: { p1: 3, p2: 3 },
    wrongIds: [],
    roundPoints: {},
    log: [],
    skipped: null,
    canSkip: false,
    gameId: null,
    daily: null,
    screens: 0,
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

  it("creates a room and goes into it, even without a name (the room gives one)", async () => {
    api({ "POST /api/slice/rooms": { code: "KQTR" } });
    const { user } = renderApp("/slice");
    await user.click(screen.getByRole("button", { name: "Create a room" }));
    const ws = await inRoom();
    expect(ws.path).toBe("/api/slice/rooms/KQTR/ws");
    expect(ws.params.get("name")).toBe("");
    expect(location.current).toBe("/slice?room=KQTR");
  });

  it("says when rooms can't be created, and checks a code before joining", async () => {
    api({ "POST /api/slice/rooms": new Response("", { status: 500 }) });
    const { user } = renderApp("/slice");
    await user.type(screen.getByLabelText("Your name"), "Ann{Enter}");
    expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't create a room right now");
    await user.type(screen.getByLabelText("Join with a code"), "AB");
    await user.click(screen.getByRole("button", { name: "Join" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Room codes are 4 letters");
    await user.type(screen.getByLabelText("Join with a code"), "CD");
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

  it("goes straight into an invite link's room, without a name if you've never picked one", async () => {
    renderApp("/slice?room=KQTR");
    expect((await inRoom(view(), "p2")).params.get("name")).toBe("");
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
  it("lets you change your name in the lobby, nudging you while it's the one the room gave you", async () => {
    const { user } = renderApp("/slice?room=KQTR");
    const ws = await inRoom(view({ players: [ANN, { ...BOB, name: "Shy Yak" }] }), "p2");
    const edit = screen.getByRole("button", { name: "Change your name" });
    expect(edit.className).toMatch(/nudge/);
    await user.click(edit);
    const field = screen.getByRole("textbox", { name: "Your name" });
    expect(field).toHaveValue("");
    await user.type(field, "ann{Enter}");
    expect(screen.getByRole("alert")).toHaveTextContent("Someone here already has that name.");
    await user.clear(field);
    await user.type(field, "Cat{Enter}");
    expect(ws.messages).toEqual([{ type: "rename", name: "Cat" }]);
    expect(localStorage.getItem("ballpark:name")).toBe('"Cat"');
    // Your own name, once picked: the pencil is quieter, and the field starts with it. Escape keeps it as it was.
    ws.receive({ type: "state", room: view({ players: [ANN, { ...BOB, name: "Cat" }] }), you: "p2" });
    await user.click(await screen.findByRole("button", { name: "Change your name" }));
    expect(screen.getByRole("button", { name: "Save" })).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Your name" })).toHaveValue("Cat");
    await user.keyboard("{Escape}");
    expect(screen.getByRole("button", { name: "Change your name" }).className).not.toMatch(/nudge/);
    await user.click(screen.getByRole("button", { name: "Change your name" }));
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(ws.messages).toHaveLength(1);
  });

  it("shows the lobby, and lets the host pick settings, remove players and start", async () => {
    localStorage.setItem("ballpark:name", '"Ann"');
    const { user } = renderApp("/slice?room=KQTR");
    const ws = await inRoom();
    expect(screen.getByRole("heading", { name: "Players 2 of 8" })).toBeInTheDocument();
    // The room's link, copied.
    await user.click(screen.getByRole("button", { name: "Copy link" }));
    expect(await screen.findByRole("button", { name: "Copied" })).toBeInTheDocument();
    expect(await navigator.clipboard.readText()).toBe(`${window.location.origin}/slice?room=KQTR`);
    await user.click(within(screen.getByRole("group", { name: "Number of categories" })).getByRole("button", { name: "10" }));
    await user.click(within(screen.getByRole("group", { name: "Hearts per category" })).getByRole("button", { name: "1" }));
    await user.click(screen.getByRole("button", { name: "45s" }));
    await user.click(screen.getByRole("button", { name: "Remove Bob" }));
    await user.click(screen.getAllByRole("button", { name: "Start game" })[0]);
    const base = { rounds: 5, timer: 0, lives: 3, mode: "turns", raceTimer: 90 };
    expect(ws.messages).toEqual([
      { type: "settings", settings: { ...base, rounds: 10 } },
      { type: "settings", settings: { ...base, lives: 1 } },
      { type: "settings", settings: { ...base, timer: 45 } },
      { type: "kick", playerId: "p2" },
      { type: "start" },
    ]);
  });

  it("lets the host pick a race, with a clock for the whole category", async () => {
    localStorage.setItem("ballpark:name", '"Ann"');
    const { user } = renderApp("/slice?room=KQTR");
    const ws = await inRoom();
    const modes = screen.getByRole("group", { name: "Mode" });
    expect(within(modes).getByRole("button", { name: /Take turns/ })).toHaveAttribute("aria-pressed", "true");
    await user.click(within(modes).getByRole("button", { name: /Race/ }));
    expect(ws.messages.at(-1)).toEqual({ type: "settings", settings: { rounds: 5, timer: 0, lives: 3, mode: "race", raceTimer: 90 } });
    ws.receive({ type: "state", room: view({ settings: { rounds: 5, timer: 0, lives: 3, mode: "race", raceTimer: 90 } }), you: "p1" });
    expect(screen.queryByRole("group", { name: "Time per turn" })).not.toBeInTheDocument();
    await user.click(within(screen.getByRole("group", { name: "Time per category" })).getByRole("button", { name: "2m" }));
    expect(ws.messages.at(-1)).toEqual({ type: "settings", settings: { rounds: 5, timer: 0, lives: 3, mode: "race", raceTimer: 120 } });
  });

  it("lets the host switch the room to Dibs, taking everyone there", async () => {
    localStorage.setItem("ballpark:name", '"Ann"');
    const { user } = renderApp("/slice?room=KQTR");
    const ws = await inRoom();
    await user.click(screen.getByRole("button", { name: "Change" }));
    const card = within(screen.getByRole("dialog", { name: "Pick a game" }));
    expect(card.getByRole("button", { name: /Slice/ })).toHaveAttribute("aria-pressed", "true");
    await user.click(card.getByRole("button", { name: /Dibs/ }));
    expect(ws.messages).toEqual([{ type: "switchGame", game: "dibs" }]);
    expect(card.getByText("Switching…")).toBeInTheDocument();
    // The room's moved: on to Dibs' room, as the same name (with no note: Ann did it).
    act(() => ws.receive({ type: "moved", game: "dibs", code: "KQTR", by: "Ann" }));
    await waitFor(() => expect(location.current).toBe("/dibs?room=KQTR"));
    await waitFor(() => expect(FakeWebSocket.last().path).toBe("/api/dibs/rooms/KQTR/ws"));
    expect(FakeWebSocket.last().params.get("name")).toBe("Ann");
  });

  it("with a TV showing the room, still switches to any game (they're all on TV)", async () => {
    localStorage.setItem("ballpark:name", '"Ann"');
    const { user } = renderApp("/slice?room=KQTR");
    const ws = await inRoom();
    await user.click(screen.getByRole("button", { name: "Change" }));
    const card = () => within(screen.getByRole("dialog", { name: "Pick a game" }));
    expect(card().getByRole("button", { name: /Offside/ })).toBeEnabled();
    act(() => ws.receive({ type: "state", you: "p1", room: view({ screens: 1 }) }));
    expect(card().getByRole("button", { name: /Offside/ })).toBeEnabled();
    expect(card().getByRole("button", { name: /Offside/ })).not.toHaveTextContent("Not on TV");
    expect(card().getByRole("button", { name: /Ballpark/ })).toBeEnabled();
    expect(card().getByRole("button", { name: /Dibs/ })).toBeEnabled();
  });

  it("shows everyone the game, and only the host can change it", async () => {
    localStorage.setItem("ballpark:name", '"Bob"');
    renderApp("/slice?room=KQTR");
    await inRoom(view(), "p2");
    expect(screen.getByRole("region", { name: "Game" })).toHaveTextContent("Slice");
    expect(screen.queryByRole("button", { name: "Change" })).toBeNull();
  });

  it("follows a room that's switched from Dibs, saying who switched", async () => {
    localStorage.setItem("ballpark:name", '"Bob"');
    renderApp("/dibs?room=KQTR");
    await waitFor(() => expect(FakeWebSocket.all.length).toBeGreaterThan(0));
    const old = FakeWebSocket.last();
    old.accept();
    act(() => old.receive({ type: "moved", game: "slice", code: "KQTR", by: "Ann" }));
    await waitFor(() => expect(location.current).toBe("/slice?room=KQTR"));
    await waitFor(() => expect(FakeWebSocket.last()).not.toBe(old));
    const ws = await inRoom(view(), "p2");
    expect(ws.path).toBe("/api/slice/rooms/KQTR/ws");
    expect(screen.getByRole("status")).toHaveTextContent("Ann switched to Slice.");
    // Gone once the game starts.
    act(() => ws.receive({ type: "state", you: "p2", room: view({ phase: "turns", category: category(countries), turn: "p1" }) }));
    expect(screen.queryByText("Ann switched to Slice.")).toBeNull();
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
        settings: { rounds: 5, timer: 30, lives: 3, mode: "turns", raceTimer: 90 },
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

  it("in a race, lets you guess with no turns, says who got there first, and closes the box once you're out", async () => {
    localStorage.setItem("ballpark:name", '"Ann"');
    const { user } = renderApp("/slice?room=KQTR");
    const race = { rounds: 5, timer: 0, lives: 3, mode: "race", raceTimer: 90 } as const;
    const room = view({
      phase: "turns",
      settings: race,
      category: category(pixar, [answer(pixar, 0, "p2")]),
      deadline: Date.now() + 60_000,
      log: [{ playerId: "p2", result: "right", label: pixar.answers[0].label, points: pixar.answers[0].points }],
    });
    const ws = await inRoom(room);
    expect(screen.queryByText("Your turn")).not.toBeInTheDocument();
    expect(screen.getByText("60")).toBeInTheDocument();
    const box = screen.getByLabelText("Your answer");
    await user.type(box, `${pixar.answers[0].label}{Enter}`);
    expect(screen.getByRole("alert")).toHaveTextContent(`Bob got ${pixar.answers[0].label} first.`);
    await user.clear(box);
    await user.type(box, "Cars 9{Enter}");
    expect(ws.messages).toEqual([{ type: "guess", text: "Cars 9" }]);
    // The box stays, empty, for the next guess.
    expect(screen.getByLabelText("Your answer")).toHaveValue("");
    ws.receive({ type: "state", room: { ...room, lives: { p1: 0, p2: 3 } }, you: "p1" });
    expect(screen.getByText("You're out for this category. Watch the others race.")).toBeInTheDocument();
    // Time's up, with hearts left: the category says so.
    ws.receive({
      type: "state",
      room: { ...room, phase: "reveal", deadline: null, category: category(pixar, [answer(pixar, 0, "p2")], true) },
      you: "p1",
    });
    expect(await screen.findByText("Time's up.")).toBeInTheDocument();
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
    expect(screen.getByLabelText("Join with a code")).toHaveValue("KQTR");
  });

  it("goes back to Yak Pack's home page when you leave a room made there", async () => {
    api({ "POST /api/slice/rooms": { code: "KQTR" } });
    const { user } = renderApp("/");
    await user.click(screen.getByRole("button", { name: "Create a room" }));
    await inRoom();
    await user.click(screen.getByRole("button", { name: "Leave room" }));
    await waitFor(() => expect(location.current).toBe("/"));
  });

  it("still goes back there after the room switches game", async () => {
    api({ "POST /api/slice/rooms": { code: "KQTR" } });
    const { user } = renderApp("/");
    await user.click(screen.getByRole("button", { name: "Create a room" }));
    const ws = await inRoom();
    act(() => ws.receive({ type: "moved", game: "dibs", code: "KQTR", by: "Ann" }));
    await waitFor(() => expect(location.current).toBe("/dibs?room=KQTR"));
    expect(location.state).toMatchObject({ from: "/", name: "Ann" });
  });

  it("stays on Slice's page when you leave a room opened from a link", async () => {
    localStorage.setItem("ballpark:name", '"Ann"');
    const { user } = renderApp("/slice?room=KQTR");
    await inRoom();
    await user.click(screen.getByRole("button", { name: "Leave room" }));
    expect(location.current).toBe("/slice");
  });

  it("goes back home when the room's full, saying so", async () => {
    localStorage.setItem("ballpark:name", '"Ann"');
    renderApp("/slice?room=KQTR");
    await waitFor(() => expect(FakeWebSocket.all).toHaveLength(1));
    FakeWebSocket.last().accept();
    FakeWebSocket.last().receive({ type: "error", error: "room_full" });
    expect(await screen.findByRole("alert")).toHaveTextContent("That room is full");
    expect(screen.getByRole("heading", { name: "Start a game" })).toBeInTheDocument();
  });
});

describe("with a TV showing the room", () => {
  it("tells the host when a TV's connected, and lets the host disconnect it", async () => {
    localStorage.setItem("ballpark:name", '"Ann"');
    const { user } = renderApp("/slice?room=KQTR");
    const ws = await inRoom();
    expect(screen.queryByText("TV connected")).toBeNull();
    ws.receive({ type: "state", you: "p1", room: view({ screens: 1 }) });
    expect(screen.getByText("TV connected")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Disconnect TV" }));
    expect(ws.messages).toEqual([{ type: "dropScreens" }]);
  });

  it("tells other players when a TV's connected, and only the host can disconnect it", async () => {
    localStorage.setItem("ballpark:name", '"Bob"');
    renderApp("/slice?room=KQTR");
    const ws = await inRoom(view(), "p2");
    expect(screen.queryByText("TV connected")).toBeNull();
    ws.receive({ type: "state", you: "p2", room: view({ screens: 1 }) });
    expect(screen.getByText("TV connected")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Disconnect TV" })).toBeNull();
  });

  it("leaves the pie, the answers and the scoreboard to the TV", async () => {
    localStorage.setItem("ballpark:name", '"Ann"');
    renderApp("/slice?room=KQTR");
    const turns = view({
      phase: "turns",
      category: category(countries, [answer(countries, 0, "p2")]),
      turn: "p1",
      log: [{ playerId: "p2", result: "right", label: "India", points: countries.answers[0].points }],
      screens: 1,
    });
    const ws = await inRoom(turns);
    expect(screen.getByText("The pie's on the TV")).toBeInTheDocument();
    expect(screen.getByText("Your turn")).toBeInTheDocument();
    expect(
      screen.getByText((_, el) => el?.tagName === "P" && el.textContent === `Bob: India +${countries.answers[0].points}`),
    ).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Scoreboard" })).toBeNull();
    // Without the TV, the pie and scoreboard are back.
    ws.receive({ type: "state", you: "p1", room: { ...turns, screens: 0 } });
    expect(screen.queryByText("The pie's on the TV")).toBeNull();
    expect(screen.getByRole("heading", { name: "Scoreboard" })).toBeInTheDocument();
    ws.receive({
      type: "state",
      you: "p1",
      room: view({ phase: "reveal", category: category(countries, [], true), roundPoints: { p1: 12 }, screens: 1 }),
    });
    expect(screen.getByText("The whole pie's on the TV")).toBeInTheDocument();
    expect(screen.getByText("+12")).toBeInTheDocument();
  });
});

describe("the TV page", () => {
  it("shows a room's lobby, its categories as they're played, and the winner", async () => {
    const { ws } = await showOnTv("slice");
    expect(ws.params.get("screen")).toBe("1");
    // Its sounds are recorded as soon as it opens: a TV's browser is too slow to build them as they play.
    expect(vi.mocked(prepare)).toHaveBeenCalledWith(TV_SOUNDS);
    // No game's How to play: the TV only watches.
    expect(screen.queryByRole("button", { name: "How to play" })).toBeNull();
    ws.receive({ type: "state", you: "", room: view({ screens: 1 }) });
    expect(screen.getByText("Scan the QR code")).toBeInTheDocument();
    // A QR code of the invite link, drawn once its encoder has loaded.
    const qr = screen.getByRole("img", { name: "QR code to join room KQTR" });
    await waitFor(() => expect(qr.querySelector("path")?.getAttribute("d")).toMatch(/^M\d/));
    expect(screen.getByText("Waiting for Ann to start · 5 categories · 3 hearts each · no time limit")).toBeInTheDocument();
    // Music the whole time, started once.
    expect(vi.mocked(startMusic).mock.calls).toEqual([["sunnyHop", 0]]);
    vi.mocked(startMusic).mockClear();
    // A 3-2-1 countdown with the first category (and no music), before the first turn.
    ws.receive({
      type: "state",
      you: "",
      room: view({ phase: "turns", category: category(countries), turn: "p1", startsAt: Date.now() + 1_000, screens: 1 }),
    });
    expect(screen.getByRole("timer", { name: "Starting in 1" })).toBeInTheDocument();
    expect(screen.getByText("First category")).toBeInTheDocument();
    expect(vi.mocked(stopMusic)).toHaveBeenCalled();
    vi.mocked(stopMusic).mockClear();
    // …then the first turn, and the music again, after the "start" notes.
    await waitFor(() => expect(screen.getByText("is guessing")).toBeInTheDocument(), { timeout: 2_000 });
    expect(vi.mocked(startMusic).mock.calls).toEqual([["sunnyHop", 0.5]]);
    ws.receive({
      type: "state",
      you: "",
      room: view({
        phase: "turns",
        category: category(countries, [answer(countries, 0, "p1")]),
        turn: "p2",
        log: [{ playerId: "p1", result: "right", label: "India", points: countries.answers[0].points }],
        settings: { rounds: 5, timer: 30, lives: 3, mode: "turns", raceTimer: 90 },
        deadline: Date.now() + 25_000,
        screens: 1,
      }),
    });
    expect(screen.getByRole("heading", { name: countries.title })).toBeInTheDocument();
    expect(screen.getByText("is guessing")).toBeInTheDocument();
    expect(
      screen.getByText((_, el) => el?.tagName === "P" && el.textContent === `Ann: India +${countries.answers[0].points}`),
    ).toBeInTheDocument();
    ws.receive({
      type: "state",
      you: "",
      room: view({ phase: "reveal", category: category(countries, [], true), screens: 1 }),
    });
    expect(screen.getByText("Category over")).toBeInTheDocument();
    expect(screen.getByText("Waiting for Ann to continue…")).toBeInTheDocument();
    // Turned down while the category's end sounds, then back up.
    expect(vi.mocked(setMusicLevel)).toHaveBeenLastCalledWith(0.3);
    ws.receive({
      type: "state",
      you: "",
      room: view({
        phase: "finished",
        players: [
          { ...ANN, score: 40 },
          { ...BOB, score: 90 },
        ],
        screens: 1,
      }),
    });
    expect(screen.getByRole("heading", { name: "Bob wins!" })).toBeInTheDocument();
    expect(vi.mocked(setMusicLevel)).toHaveBeenLastCalledWith(0.3);
    expect(vi.mocked(startMusic)).toHaveBeenCalledTimes(1);
    expect(vi.mocked(stopMusic)).not.toHaveBeenCalled();
    // Nothing is ever sent but heartbeats.
    expect(ws.messages).toEqual([]);
  });

  it("goes back to the games when the host disconnects it", async () => {
    const { ws } = await showOnTv("slice");
    ws.receive({ type: "error", error: "kicked" });
    expect(await screen.findByText("The host disconnected this TV.")).toBeInTheDocument();
    // Back to the games, where the remote's first arrow goes to Slice (the room's game).
    expect(screen.getByRole("button", { name: "Slice", description: "Create room" })).toHaveAttribute("data-arrow-start");
  });

  it("follows the room when the host switches it to Dibs", async () => {
    const { ws } = await showOnTv("slice");
    ws.receive({ type: "state", you: "", room: view({ screens: 1 }) });
    act(() => ws.receive({ type: "moved", game: "dibs", code: "KQTR", by: "Ann" }));
    await waitFor(() => expect(FakeWebSocket.last().path).toBe("/api/dibs/rooms/KQTR/ws"));
    expect(FakeWebSocket.last().params.get("screen")).toBe("1");
  });

  it("follows the room to Offside", async () => {
    const { ws } = await showOnTv("slice");
    act(() => ws.receive({ type: "moved", game: "offside", code: "KQTR", by: "Ann" }));
    await waitFor(() => expect(FakeWebSocket.last().path).toBe("/api/offside/rooms/KQTR/ws"));
    expect(FakeWebSocket.last().params.get("screen")).toBe("1");
  });

  it("shows its room again after a reload, the game it's moved to included, until it leaves", async () => {
    const { ws, unmount } = await showOnTv("slice");
    const reload = async () => {
      unmount();
      const opened = FakeWebSocket.all.length;
      const page = renderApp("/tv");
      await waitFor(() => expect(FakeWebSocket.all.length).toBe(opened + 1));
      const again = FakeWebSocket.last();
      again.accept();
      return { page, again };
    };
    act(() => ws.receive({ type: "moved", game: "dibs", code: "KQTR", by: "Ann" }));
    await waitFor(() => expect(FakeWebSocket.last().path).toBe("/api/dibs/rooms/KQTR/ws"));
    const { page, again } = await reload();
    expect(again.path).toBe("/api/dibs/rooms/KQTR/ws");
    expect(again.params.get("screen")).toBe("1");
    // A room that's closed since: back to the games, and a reload stays there.
    act(() => again.receive({ type: "error", error: "no_room" }));
    expect(await screen.findByText("That room has closed.")).toBeInTheDocument();
    page.unmount();
    renderApp("/tv");
    expect(screen.getByRole("button", { name: "Dibs", description: "Create room" })).toBeInTheDocument();
  });
});

describe("a daily pie room", () => {
  const day = "2026-11-16";
  const dailyView = (over: Partial<RoomView> = {}) =>
    view({
      code: "PIE",
      players: [{ ...ANN, name: "You", score: 60 }],
      order: ["p1"],
      settings: { rounds: 5, timer: 30, lives: 3, mode: "turns", raceTimer: 90 },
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
    // Music while it's played.
    expect(vi.mocked(startMusic).mock.calls).toEqual([["sunnyHop", 0]]);
    ws.receive({
      type: "state",
      you: "p1",
      room: dailyView({ phase: "reveal", round: 4, category: category(countries, [], true), roundPoints: { p1: 20 } }),
    });
    expect(screen.getByText("this category")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "See your results" }).length).toBeGreaterThan(0);
    expect(vi.mocked(stopMusic)).not.toHaveBeenCalled();
    ws.receive({ type: "state", you: "p1", room: dailyView({ phase: "finished" }) });
    expect(screen.getByText(/Saving your pie/)).toBeInTheDocument();
    expect(vi.mocked(stopMusic)).toHaveBeenCalled();
  });

  it("has no music in a room with friends", async () => {
    localStorage.setItem("ballpark:name", '"Ann"');
    renderApp("/slice?room=KQTR");
    const ws = await inRoom(view({ players: [ANN, BOB] }));
    ws.receive({
      type: "state",
      you: "p1",
      room: view({ players: [ANN, BOB], phase: "turns", category: category(countries), turn: "p1" }),
    });
    expect(screen.getByText("Your turn")).toBeInTheDocument();
    expect(vi.mocked(startMusic)).not.toHaveBeenCalled();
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
