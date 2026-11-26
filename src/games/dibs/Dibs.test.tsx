// Dibs' screens: the home cards, playing a Daily (typing words, then saving), its results, and a room with friends
// (lobby, a round with someone else calling dibs first, game over). FakeWebSocket plays the room server.
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { location, renderApp } from "../../test/render";
import { api, calls, type ApiCall } from "../../test/api";
import { FakeWebSocket } from "../../test/socket";
import { showOnTv } from "../../test/tv";
import { dailyDay } from "../../lib/daily/daily";
import type { DailyResults, DailyToday, DibsGameResult } from "../../lib/apiTypes";
import type { PublicGrid, PublicPlayer, RoomView } from "./protocol";
import { prepare, play, setMusicLevel, startMusic, stopMusic } from "../../lib/sound";
import { TV_SOUNDS } from "./components/Tv";

// Sounds: recorded rather than played.
vi.mock("../../lib/sound", async (original) => ({
  ...(await original<typeof import("../../lib/sound")>()),
  play: vi.fn<typeof import("../../lib/sound").play>(),
  prepare: vi.fn<typeof import("../../lib/sound").prepare>(),
  startMusic: vi.fn<typeof import("../../lib/sound").startMusic>(),
  stopMusic: vi.fn<typeof import("../../lib/sound").stopMusic>(),
  setMusicLevel: vi.fn<typeof import("../../lib/sound").setMusicLevel>(),
}));
/** The sounds played since the last call, as "name" or "name:step". */
function sounds(): string[] {
  const calls = vi.mocked(play).mock.calls.map(([name, o]) => (o?.step != null ? `${name}:${o.step}` : name));
  vi.mocked(play).mockClear();
  return calls;
}

const day = dailyDay();
// C A T S X / D O G E X / R A T S X / B I R D X / F I S H X
const GRID: PublicGrid = {
  letters: "CATSXDOGEXRATSXBIRDXFISHX",
  size: 5,
  theme: "animals",
  words: ["cat", "cats", "dog", "dogs", "goat", "rat", "rats", "bird", "fish", "cast"],
  themeWords: ["cat", "cats", "dog", "dogs", "goat", "rat", "rats", "bird", "fish"],
  hidden: "dogs",
};
const todayInfo = (play: DailyToday["play"] = null, streak = 0): DailyToday => ({
  day,
  number: 12,
  nextAt: Date.now() + 3 * 3600_000,
  players: 412,
  play,
  streak,
});

afterEach(() => {
  localStorage.clear();
  vi.useRealTimers();
  vi.mocked(startMusic).mockClear();
  vi.mocked(stopMusic).mockClear();
});

describe("the home screen", () => {
  it("offers today's Daily and a room with friends", async () => {
    api({ "GET /api/dibs/daily": todayInfo(null, 3) });
    renderApp("/dibs");
    expect(document.title).toBe("Dibs · Yak Pack");
    expect(await screen.findByRole("heading", { name: "Daily #12" })).toBeInTheDocument();
    // Face down: the theme is a surprise until you play.
    expect(screen.getByText("Theme: ?")).toBeInTheDocument();
    expect(screen.getByText("🔥 3-day streak · 412 played")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Play" })).toHaveAttribute("href", `/dibs/daily/${day}`);
    expect(screen.getByRole("button", { name: "Create a room" })).toBeInTheDocument();
  });

  it("shows your record with friends: games played and your 1st, 2nd and 3rd places", async () => {
    api({ "GET /api/dibs/daily": todayInfo(), "GET /api/dibs/stats": { played: 24, first: 9, second: 7, third: 5 } });
    renderApp("/dibs");
    expect(await screen.findByRole("heading", { name: "Your games" })).toBeInTheDocument();
    await waitFor(() => expect(screen.getByText("Played").nextSibling).toHaveTextContent("24"));
    expect(screen.getByText("🥇 1st").nextSibling).toHaveTextContent("9");
    expect(screen.getByText("🥈 2nd").nextSibling).toHaveTextContent("7");
    expect(screen.getByText("🥉 3rd").nextSibling).toHaveTextContent("5");
    // The plain address, which the browser may answer from its copy of the last few minutes.
    expect(calls.find((c) => c.path.startsWith("/api/dibs/stats"))?.path).toBe("/api/dibs/stats");
  });

  it("asks for your record afresh after a game with friends ends", async () => {
    localStorage.setItem("dibs:stats-since", "1234");
    api({ "GET /api/dibs/daily": todayInfo(), "GET /api/dibs/stats": { played: 1, first: 1, second: 0, third: 0 } });
    renderApp("/dibs");
    await waitFor(() => expect(screen.getByText("Played").nextSibling).toHaveTextContent("1"));
    expect(calls.find((c) => c.path.startsWith("/api/dibs/stats"))?.path).toBe("/api/dibs/stats?since=1234");
  });

  it("invites a new player to start a record", async () => {
    api({ "GET /api/dibs/daily": todayInfo(), "GET /api/dibs/stats": { played: 0, first: 0, second: 0, third: 0 } });
    renderApp("/dibs");
    expect(await screen.findByText("Play with friends to start your record.")).toBeInTheDocument();
  });

  it("turns the grid face up once you've played, with your points, Top % and the theme", async () => {
    api({
      "GET /api/dibs/daily": todayInfo({ total: 31, finished: true, top: 18 }),
      [`GET /api/dibs/daily/${day}/results`]: {
        status: "finished",
        day,
        number: 12,
        total: 31,
        counts: [[31, 1]],
        items: [],
        gameId: "g_1",
      },
      "GET /api/games/g_1": {
        id: "g_1",
        gameType: "dibs",
        mode: "daily",
        day,
        number: 12,
        size: 5,
        seconds: 120,
        finishedAt: Date.now(),
        letters: GRID.letters,
        theme: "animals",
        hidden: "dogs",
        players: [{ player: 0, name: "Zach", score: 31, place: 1, isYou: true, color: 0 }],
        words: [{ word: "cat", points: 2, theme: true, hidden: false, by: "Zach" }],
        hiddenBy: null,
        missed: [],
      } satisfies DibsGameResult,
    });
    renderApp("/dibs");
    expect(await screen.findByText("Daily #12 · Done")).toBeInTheDocument();
    expect(screen.getByText("Top 18%")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "See results" })).toBeInTheDocument();
    expect(await screen.findByText("🐾 Animals")).toBeInTheDocument();
    expect(screen.getByText(/^1 word · next in/)).toBeInTheDocument();
  });

  it("tries again when today's Daily gets no answer", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    let asked = 0;
    api({ "GET /api/dibs/daily": () => (++asked === 1 ? new Promise(() => {}) : todayInfo()) });
    renderApp("/dibs");
    expect(screen.getByRole("button", { name: "Loading…" })).toBeDisabled();
    await waitFor(() => expect(asked).toBe(1));
    act(() => void vi.advanceTimersByTime(10_000));
    expect(await screen.findByRole("heading", { name: "Daily #12" })).toBeInTheDocument();
    expect(asked).toBe(2);
  });

  it("says it couldn't load today's Daily after two tries with no answer", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    let asked = 0;
    api({ "GET /api/dibs/daily": () => (asked++, new Promise(() => {})) });
    renderApp("/dibs");
    await waitFor(() => expect(asked).toBe(1));
    act(() => void vi.advanceTimersByTime(10_000));
    await waitFor(() => expect(asked).toBe(2));
    act(() => void vi.advanceTimersByTime(10_000));
    expect(await screen.findByText("Couldn't load today's grid. Try again in a moment.")).toBeInTheDocument();
  });

  it("shows a played Daily's grid face up straight away on a return visit, never face down first", async () => {
    localStorage.setItem("dibs:card", JSON.stringify({ day, letters: GRID.letters, size: 5, hidden: "dogs", theme: "animals", words: 7 }));
    api({ "GET /api/dibs/daily": () => new Promise(() => {}) });
    renderApp("/dibs");
    // Before anything has loaded: face up, with the theme.
    expect(document.querySelector('[class*="faceUp"]')).not.toBeNull();
    expect(screen.getByText("🐾 Animals")).toBeInTheDocument();
  });

  it("fetches the played grid by its game, then remembers it", async () => {
    api({
      "GET /api/dibs/daily": todayInfo({ total: 31, finished: true, top: 18, gameId: "g_7" }),
      "GET /api/games/g_7": {
        id: "g_7",
        gameType: "dibs",
        mode: "daily",
        day,
        number: 12,
        size: 5,
        seconds: 120,
        finishedAt: Date.now(),
        letters: GRID.letters,
        theme: "animals",
        hidden: "dogs",
        players: [{ player: 0, name: "Zach", score: 31, place: 1, isYou: true, color: 0 }],
        words: [{ word: "cat", points: 2, theme: true, hidden: false, by: "Zach" }],
        hiddenBy: null,
        missed: [],
      } satisfies DibsGameResult,
    });
    renderApp("/dibs");
    // Not loaded yet: a plain grid, not face down.
    expect(document.querySelector('[class*="blank"]')).not.toBeNull();
    expect(await screen.findByText("🐾 Animals")).toBeInTheDocument();
    expect(calls.some((c) => c.path.includes("/results"))).toBe(false);
    expect(JSON.parse(localStorage.getItem("dibs:card")!)).toMatchObject({ day, hidden: "dogs", words: 1 });
  });

  it("forgets a remembered grid if today's Daily isn't played here", async () => {
    localStorage.setItem("dibs:card", JSON.stringify({ day, letters: GRID.letters, size: 5, hidden: "dogs", theme: "animals", words: 7 }));
    api({ "GET /api/dibs/daily": todayInfo() });
    renderApp("/dibs");
    expect(await screen.findByText("Theme: ?")).toBeVisible();
    expect(localStorage.getItem("dibs:card")).toBeNull();
  });

  it("creates a room under your name", async () => {
    api({ "GET /api/dibs/daily": todayInfo(), "POST /api/dibs/rooms": { code: "KQTR" } });
    const { user } = renderApp("/dibs");
    await user.type(await screen.findByLabelText("Your name"), "Zach");
    await user.click(screen.getByRole("button", { name: "Create a room" }));
    await waitFor(() => expect(FakeWebSocket.all).toHaveLength(1));
    expect(FakeWebSocket.last().path).toBe("/api/dibs/rooms/KQTR/ws");
    expect(FakeWebSocket.last().params.get("name")).toBe("Zach");
  });

  it("joins a room with its code", async () => {
    api({ "GET /api/dibs/daily": todayInfo() });
    const { user } = renderApp("/dibs");
    await user.type(await screen.findByLabelText("Your name"), "Zach");
    await user.type(screen.getByLabelText("Join with a code"), "kqt");
    await user.click(screen.getByRole("button", { name: "Join" }));
    expect(screen.getByRole("alert")).toHaveTextContent("4 letters");
    await user.type(screen.getByLabelText("Join with a code"), "r");
    await user.click(screen.getByRole("button", { name: "Join" }));
    await waitFor(() => expect(FakeWebSocket.all).toHaveLength(1));
    expect(FakeWebSocket.last().path).toBe("/api/dibs/rooms/KQTR/ws");
  });

  it("goes straight into an invite link's room, without a name if you've never picked one", async () => {
    api({ "GET /api/dibs/daily": todayInfo() });
    renderApp("/dibs?room=KQTR");
    await waitFor(() => expect(FakeWebSocket.all).toHaveLength(1));
    expect(FakeWebSocket.last().path).toBe("/api/dibs/rooms/KQTR/ws");
    expect(FakeWebSocket.last().params.get("name")).toBe("");
  });
});

describe("playing the Daily", () => {
  // A returning player: How it works (before your first daily) is tested in src/lib/daily/Daily.test.tsx.
  beforeEach(() => localStorage.setItem("dibs:daily-intro-seen", "1"));

  it("checks typed words, keeps score, and saves your words when time's up", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    let saved: unknown = null;
    let finished = false;
    api({
      [`GET /api/dibs/daily/${day}/results`]: () =>
        finished
          ? ({ status: "finished", day, number: 12, total: 24, counts: [[24, 1]], items: [], gameId: "g_1" } satisfies DailyResults)
          : ({ status: "not_played", day, number: 12 } satisfies DailyResults),
      [`POST /api/dibs/daily/${day}/start`]: { grid: GRID, number: 12 },
      [`POST /api/dibs/daily/${day}/finish`]: (c: ApiCall) => {
        saved = c.body;
        finished = true;
        return { gameId: "g_1", total: 24 };
      },
      "GET /api/games/g_1": {
        id: "g_1",
        gameType: "dibs",
        mode: "daily",
        day,
        number: 12,
        size: 5,
        seconds: 120,
        finishedAt: Date.now(),
        letters: GRID.letters,
        theme: "animals",
        hidden: "dogs",
        players: [{ player: 0, name: "Zach", score: 24, place: 1, isYou: true, color: 0 }],
        words: [
          { word: "cat", points: 2, theme: true, hidden: false, by: "Zach" },
          { word: "dogs", points: 20, theme: true, hidden: true, by: "Zach" },
          { word: "cast", points: 2, theme: false, hidden: false, by: "Zach" },
        ],
        hiddenBy: "Zach",
        missed: [{ word: "goat", points: 4, theme: true }],
      } satisfies DibsGameResult,
    });
    const { user } = renderApp(`/dibs/daily/${day}`);
    // First a 3-2-1 countdown with the theme, a tick each second, and the grid hidden. Then the clock starts.
    expect(await screen.findByRole("timer", { name: "Starting in 3" })).toBeInTheDocument();
    expect(screen.getByText("This round's theme")).toBeInTheDocument();
    expect(screen.queryByRole("grid")).not.toBeInTheDocument();
    expect(screen.getByRole("timer", { name: "Time left" })).toHaveTextContent("2:00");
    await act(() => vi.advanceTimersByTimeAsync(1000));
    expect(screen.getByRole("timer", { name: "Starting in 2" })).toBeInTheDocument();
    await act(() => vi.advanceTimersByTimeAsync(1000));
    expect(screen.getByRole("timer", { name: "Starting in 1" })).toBeInTheDocument();
    await act(() => vi.advanceTimersByTimeAsync(1000));
    expect(screen.queryByText("This round's theme")).not.toBeInTheDocument();
    expect(screen.getByRole("grid")).toBeInTheDocument();
    expect(sounds()).toEqual(["tick", "tick", "tick", "start"]);
    // The music starts with the clock, just after the "start" notes.
    expect(vi.mocked(startMusic).mock.calls).toEqual([["musicBox", 0.5]]);
    expect(stopMusic).not.toHaveBeenCalled();
    expect(screen.getByText("Animals")).toBeInTheDocument();
    expect(screen.getByRole("timer")).toHaveTextContent("2:00");
    // At the bottom, like a room: the Daily's number, the speaker and Leave.
    expect(screen.getByText("#12")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Turn sound (on|off)/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Leave" })).toBeInTheDocument();

    // The page doesn't scroll while playing.
    expect(document.documentElement.style.overflow).toBe("hidden");
    // Nothing can be selected or long-pressed, and there's no right-click menu.
    expect(document.body.style.getPropertyValue("user-select")).toBe("none");
    expect(fireEvent.contextMenu(document.body)).toBe(false);
    sounds();
    await user.keyboard("cat{Enter}");
    expect(screen.getByRole("status")).toHaveTextContent("CAT Theme word! +2");
    // A theme word is celebrated: a gold message, and a count on the theme badge.
    expect(screen.getByRole("status").firstElementChild!.className).toMatch(/messageTheme/);
    expect(screen.getByLabelText("1 theme word")).toHaveTextContent("1");
    // A knock a step higher for each letter, then the theme word's run.
    expect(sounds()).toEqual(["letter:0", "letter:1", "letter:2", "themeWord:3"]);
    await user.keyboard("cat{Enter}");
    expect(screen.getByRole("status")).toHaveTextContent("CAT already found");
    expect(sounds().at(-1)).toBe("alreadyFound");
    await user.keyboard("cxt{Enter}");
    expect(screen.getByRole("status")).toHaveTextContent("CXT isn't in our word list");
    // It stays on screen for a moment, marked as not a word (red, with a shake).
    const sentWord = document.querySelector('[aria-live="polite"]')!;
    expect(sentWord).toHaveTextContent("cxt");
    expect(sentWord.className).toMatch(/notWord/);
    expect(sounds().at(-1)).toBe("notWord");
    await user.keyboard("ca{Enter}");
    expect(screen.getByRole("status")).toHaveTextContent("3+ letters");
    await user.keyboard("dogs{Enter}");
    expect(screen.getByRole("status")).toHaveTextContent("⭐ DOGS The best word! +20");
    expect(sounds().at(-1)).toBe("hiddenWord");
    await user.keyboard("cast{Enter}");
    expect(screen.getByRole("status")).toHaveTextContent("CAST +2");
    // No running score or word list while playing: those wait for the results.
    expect(screen.queryByText(/points ·/)).not.toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "Your words" })).not.toBeInTheDocument();
    // Kept in the browser, so a reload carries on.
    expect(JSON.parse(localStorage.getItem(`dibs:daily:${day}`)!).found).toEqual(["cast", "dogs", "cat"]);

    // Time's up: "Time's up!" over the grid for a moment, taking no more words, then the words are saved and the
    // results open.
    act(() => void vi.advanceTimersByTime(120_000));
    expect(screen.getByText("Time's up!")).toBeInTheDocument();
    expect(sounds().at(-1)).toBe("timesUp");
    await user.keyboard("goat{Enter}");
    expect(sounds()).toEqual([]);
    expect(calls.some((c) => c.path === `/api/dibs/daily/${day}/finish`)).toBe(false);
    act(() => void vi.advanceTimersByTime(1_500));
    expect(await screen.findByText("Your words")).toBeInTheDocument();
    // And stops when time's up.
    expect(stopMusic).toHaveBeenCalled();
    expect(screen.getByText("3 words · 2 animal words")).toBeInTheDocument();
    // Your best is the most points: the hidden word, found, so it isn't in the missed list.
    expect(screen.getByText("Your best").nextElementSibling).toHaveTextContent("⭐ dogs+20");
    expect(saved).toEqual({ words: ["cast", "dogs", "cat"] });
    expect(localStorage.getItem(`dibs:daily:${day}`)).toBeNull();
    expect(screen.getByText("Best words you missed")).toBeInTheDocument();
    expect(document.documentElement.style.overflow).toBe("");
    expect(document.body.style.getPropertyValue("user-select")).toBe("");
    expect(fireEvent.contextMenu(document.body)).toBe(true);
    expect(screen.getByText("goat")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "All words →" })).toHaveAttribute("href", "/dibs/results/g_1");
  });

  it("saves when the clock runs out", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    api({
      [`GET /api/dibs/daily/${day}/results`]: { status: "not_played", day, number: 12 } satisfies DailyResults,
      [`POST /api/dibs/daily/${day}/start`]: { grid: GRID, number: 12 },
      [`POST /api/dibs/daily/${day}/finish`]: { gameId: "g_1", total: 0 },
    });
    renderApp(`/dibs/daily/${day}`);
    expect(await screen.findByText("This round's theme")).toBeInTheDocument();
    act(() => void vi.advanceTimersByTime(125_000));
    await waitFor(() => expect(calls.some((c) => c.path === `/api/dibs/daily/${day}/finish`)).toBe(true));
  });
});

const ANN: PublicPlayer = { id: "p1", name: "Ann", isHost: true, connected: true, score: 0, color: 0 };
const BOB: PublicPlayer = { id: "p2", name: "Bob", isHost: false, connected: true, score: 0, color: 1 };
const view = (over: Partial<RoomView> = {}): RoomView => ({
  code: "KQTR",
  phase: "lobby",
  settings: { mode: "dibs", size: 5, seconds: 120 },
  players: [ANN, BOB],
  grid: null,
  claims: [],
  startsAt: null,
  deadline: null,
  hiddenBy: null,
  missed: [],
  gameId: null,
  revealSkipped: false,
  revealFast: false,
  revealDone: false,
  screens: 0,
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

describe("a room with friends", () => {
  it("lets the host pick the mode, grid and time, and start", async () => {
    localStorage.setItem("ballpark:name", JSON.stringify("Ann"));
    const { user } = renderApp("/dibs?room=KQTR");
    const ws = await inRoom(view());
    expect(screen.getByText("KQTR", { selector: "p" })).toBeInTheDocument();
    expect(screen.getByText("Players (2/8)")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Start game" })).toHaveLength(2);
    expect(screen.getByText(/The first to find a word gets it/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Share" }));
    await user.click(screen.getByRole("button", { name: "6×6" }));
    await user.click(screen.getByRole("button", { name: "3 min" }));
    await user.click(screen.getAllByRole("button", { name: "Start game" })[0]);
    expect(ws.messages).toEqual([
      { type: "settings", settings: { mode: "share", size: 5, seconds: 120 } },
      { type: "settings", settings: { mode: "dibs", size: 6, seconds: 120 } },
      { type: "settings", settings: { mode: "dibs", size: 5, seconds: 180 } },
      { type: "start" },
    ]);
    // In Share, the note says how it works.
    act(() => ws.receive({ type: "state", you: "p1", room: view({ settings: { mode: "share", size: 5, seconds: 120 } }) }));
    expect(screen.getByText(/Everyone scores the words they find\. Words only you find score double\./)).toBeInTheDocument();
  });

  it("lets the host switch the room to Slice, and says so to the others there", async () => {
    localStorage.setItem("ballpark:name", JSON.stringify("Ann"));
    const { user } = renderApp("/dibs?room=KQTR");
    const ws = await inRoom(view());
    await user.click(screen.getByRole("button", { name: "Change" }));
    const card = within(screen.getByRole("dialog", { name: "Pick a game" }));
    expect(card.getByRole("button", { name: /Dibs/ })).toHaveAttribute("aria-pressed", "true");
    await user.click(card.getByRole("button", { name: /Slice/ }));
    expect(ws.messages).toEqual([{ type: "switchGame", game: "slice" }]);
    act(() => ws.receive({ type: "moved", game: "slice", code: "KQTR", by: "Ann" }));
    await waitFor(() => expect(location.current).toBe("/slice?room=KQTR"));
    await waitFor(() => expect(FakeWebSocket.last().path).toBe("/api/slice/rooms/KQTR/ws"));
  });

  it("shows who switched the room to Dibs, and only the host can change the game", async () => {
    localStorage.setItem("ballpark:name", JSON.stringify("Bob"));
    renderApp("/slice?room=KQTR");
    await waitFor(() => expect(FakeWebSocket.all.length).toBeGreaterThan(0));
    const old = FakeWebSocket.last();
    old.accept();
    act(() => old.receive({ type: "moved", game: "dibs", code: "KQTR", by: "Ann" }));
    await waitFor(() => expect(FakeWebSocket.last()).not.toBe(old));
    await inRoom(view(), "p2");
    expect(screen.getByRole("status")).toHaveTextContent("Ann switched to Dibs.");
    expect(screen.getByRole("region", { name: "Game" })).toHaveTextContent("Dibs");
    expect(screen.queryByRole("button", { name: "Change" })).toBeNull();
  });

  it("calls dibs on words, says when someone was faster, and shows the standings", async () => {
    localStorage.setItem("ballpark:name", JSON.stringify("Ann"));
    const { user } = renderApp("/dibs?room=KQTR");
    const playing = view({ phase: "playing", grid: GRID, deadline: Date.now() + 60_000 });
    const ws = await inRoom(playing);
    expect(screen.getByText("Animals")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Turn sound (on|off)/ })).toBeInTheDocument();
    // No music with friends: everyone's phones would play it at once.
    expect(startMusic).not.toHaveBeenCalled();

    await user.keyboard("cats{Enter}");
    expect(ws.messages.at(-1)).toEqual({ type: "claim", word: "cats" });
    ws.receive({ type: "claimed", claim: { word: "cats", result: "taken", by: "p2" } });
    expect(screen.getByRole("status")).toHaveTextContent("Too slow! Bob called dibs on CATS");
    expect(sounds().at(-1)).toBe("alreadyFound");

    ws.receive({
      type: "state",
      you: "p1",
      room: {
        ...playing,
        claims: [{ word: "cats", by: "p2", points: 2, theme: true, hidden: false }],
        players: [ANN, { ...BOB, score: 2 }],
      },
    });
    // Nothing about anyone's words or scores while playing: no points, no list, no "called dibs on" line.
    // (The "Too slow!" message for a taken word still says who called dibs on it.)
    expect(screen.getAllByText(/called dibs on/).every((el) => el.closest('[role="status"]'))).toBe(true);
    expect(screen.queryByRole("list", { name: "Your words" })).not.toBeInTheDocument();
    expect(screen.queryByText(/Bob \d/)).not.toBeInTheDocument();
    // Already claimed: the app says so without asking the server.
    const sent = ws.messages.length;
    await user.keyboard("cats{Enter}");
    expect(ws.messages).toHaveLength(sent);
    expect(screen.getByRole("status")).toHaveTextContent("Too slow! Bob called dibs on CATS");

    ws.receive({
      type: "state",
      you: "p1",
      room: view({
        phase: "over",
        grid: GRID,
        players: [
          { ...ANN, score: 22 },
          { ...BOB, score: 2 },
        ],
        hiddenBy: "p1",
        claims: [
          { word: "dogs", by: "p1", points: 20, theme: true, hidden: true },
          { word: "cats", by: "p2", points: 2, theme: true, hidden: false },
        ],
        missed: [{ word: "goat", points: 2, theme: true }],
        gameId: "g_2",
        revealSkipped: true,
      }),
    });
    // Your record has changed: the home page will ask for it afresh.
    expect(localStorage.getItem("dibs:stats-since")).toMatch(/^\d+$/);
    // "Time's up!" over the grid for a moment, then the results.
    expect(await screen.findByText("Time's up!")).toBeInTheDocument();
    expect(sounds().at(-1)).toBe("timesUp");
    expect(await screen.findByRole("heading", { name: "You win! 🎉" }, { timeout: 3_000 })).toBeInTheDocument();
    expect(screen.queryByText("Time's up!")).not.toBeInTheDocument();
    // The theme as a badge at the top of the winner card, and the grid with the hidden word traced.
    expect(screen.getByText("Animals").closest("span")).toHaveTextContent("🐾 Animals");
    expect(screen.getByRole("img", { name: /with DOGS traced/ })).toBeInTheDocument();
    expect(screen.getByText(/You found/)).toHaveTextContent("⭐ You found the best word: dogs · +20"); // shown in capitals
    expect(screen.getByRole("button", { name: "Play again" })).toBeInTheDocument();
    expect(screen.getByText("goat")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Change settings" }));
    expect(ws.messages.at(-1)).toEqual({ type: "lobby" });

    // All words, in the room (it isn't saved anywhere): every word in its finder's colour, with a legend.
    await user.click(screen.getByRole("button", { name: "All words →" }));
    expect(screen.getByText("2 words found")).toBeInTheDocument();
    expect(screen.getByRole("list", { name: "Players" })).toHaveTextContent("AnnBob");
    expect(screen.getByText("Nobody called dibs on")).toBeInTheDocument();
    expect(screen.getByText("goat")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "← Results" }));
    expect(screen.getByRole("heading", { name: "You win! 🎉" })).toBeInTheDocument();
  });
});

describe("a room in Share", () => {
  it("sends a word someone else found (it's yours too), but not one you have", async () => {
    localStorage.setItem("ballpark:name", JSON.stringify("Ann"));
    const { user } = renderApp("/dibs?room=KQTR");
    const playing = view({
      phase: "playing",
      settings: { mode: "share", size: 5, seconds: 120 },
      grid: GRID,
      deadline: Date.now() + 60_000,
      claims: [
        { word: "cats", by: "p2", points: 2, theme: true, hidden: false },
        { word: "rat", by: "p2", also: ["p1"], points: 2, theme: true, hidden: false },
      ],
    });
    const ws = await inRoom(playing);
    await user.keyboard("cats{Enter}");
    expect(ws.messages.at(-1)).toEqual({ type: "claim", word: "cats" });
    expect(screen.getByRole("status")).toHaveTextContent("CATS Got it! A theme word");
    const sent = ws.messages.length;
    await user.keyboard("rat{Enter}");
    expect(ws.messages).toHaveLength(sent);
    expect(screen.getByRole("status")).toHaveTextContent("RAT is already yours");
  });
});

describe("a game's results", () => {
  it("traces the hidden word through the grid, numbered in order", async () => {
    api({
      "GET /api/games/g_9": {
        id: "g_9",
        gameType: "dibs",
        mode: "daily",
        day,
        number: 12,
        size: 5,
        seconds: 120,
        finishedAt: Date.now(),
        letters: GRID.letters,
        theme: "animals",
        hidden: "dogs",
        players: [{ player: 0, name: "Zach", score: 2, place: 1, isYou: true, color: 0 }],
        words: [{ word: "cat", points: 2, theme: true, hidden: false, by: "Zach" }],
        hiddenBy: null,
        missed: [],
      } satisfies DibsGameResult,
    });
    renderApp("/dibs/results/g_9");
    const grid = await screen.findByRole("img", { name: /with DOGS traced/ });
    // D O G across the second row, then the S diagonally above the G.
    const steps = [...grid.querySelectorAll("i")].map((n) => [n.textContent, n.parentElement!.textContent!.slice(-1)]);
    expect(steps.sort()).toEqual([
      ["1", "D"],
      ["2", "O"],
      ["3", "G"],
      ["4", "S"],
    ]);
  });
});

describe("the reveal at the end of a round with friends", () => {
  const claims = [
    { word: "dogs", by: "p2", points: 20, theme: true, hidden: true },
    { word: "goat", by: "p1", points: 4, theme: true, hidden: false },
    { word: "cat", by: "p2", points: 2, theme: true, hidden: false },
  ];
  const over = view({
    phase: "over",
    grid: GRID,
    claims,
    players: [
      { ...ANN, score: 4 },
      { ...BOB, score: 22 },
    ],
    hiddenBy: "p2",
    gameId: "g_3",
  });

  it("traces each word, lowest points first, adding to its finder's score, then shows the standings", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    sessionStorage.clear();
    localStorage.setItem("ballpark:name", JSON.stringify("Ann"));
    renderApp("/dibs?room=KQTR");
    await inRoom(over);
    expect(screen.getByText("Time's up! Here's who got what")).toBeInTheDocument();
    const score = (name: string) => screen.getByText(name, { selector: "li > span" }).closest("li")!.querySelector("b")!.textContent;
    expect([score("Ann"), score("Bob")]).toEqual(["0", "0"]);
    // CAT (+2) first, then GOAT (+4), 0.7 seconds each, however many words there are…
    await act(() => vi.advanceTimersByTimeAsync(1_000));
    expect([score("Ann"), score("Bob")]).toEqual(["0", "2"]);
    // A theme word says so, in gold.
    expect(screen.getByText(/Theme word ×2/)).toBeInTheDocument();
    await act(() => vi.advanceTimersByTimeAsync(600));
    expect([score("Ann"), score("Bob")]).toEqual(["4", "2"]);
    // …then the best word, on a stage of its own, then the standings.
    await act(() => vi.advanceTimersByTimeAsync(800));
    expect(screen.getByText("⭐ The best word…")).toBeInTheDocument();
    await act(() => vi.advanceTimersByTimeAsync(1_600));
    expect(screen.getByText(/Bob found it/)).toBeInTheDocument();
    await act(() => vi.advanceTimersByTimeAsync(10_000));
    expect(await screen.findByRole("heading", { name: "Bob wins! 🎉" })).toBeInTheDocument();
  });

  it("in Share, adds a word to everyone who found it, says when only one player did, and shows who found how many", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    sessionStorage.clear();
    localStorage.setItem("ballpark:name", JSON.stringify("Ann"));
    renderApp("/dibs?room=KQTR");
    await inRoom(
      view({
        phase: "over",
        settings: { mode: "share", size: 5, seconds: 120 },
        grid: GRID,
        claims: [
          { word: "dogs", by: "p2", also: ["p1"], points: 20, theme: true, hidden: true },
          { word: "goat", by: "p1", points: 8, theme: true, hidden: false, rare: true },
          { word: "cat", by: "p2", also: ["p1"], points: 2, theme: true, hidden: false },
        ],
        players: [
          { ...ANN, score: 30 },
          { ...BOB, score: 22 },
        ],
        hiddenBy: "p2",
        missed: [{ word: "bird", points: 4, theme: true }],
      }),
    );
    const score = (name: string) => screen.getByText(name, { selector: "li > span" }).closest("li")!.querySelector("b")!.textContent;
    // CAT, found by both: +2 each.
    await act(() => vi.advanceTimersByTimeAsync(1_000));
    expect(screen.getByText(/\+2 each · Bob and Ann/)).toBeInTheDocument();
    expect([score("Ann"), score("Bob")]).toEqual(["2", "2"]);
    // GOAT, Ann's alone: double.
    await act(() => vi.advanceTimersByTimeAsync(600));
    expect(screen.getByText("Only Ann ×2")).toBeInTheDocument();
    expect([score("Ann"), score("Bob")]).toEqual(["10", "2"]);
    await act(() => vi.advanceTimersByTimeAsync(2_400));
    expect(screen.getByText(/Bob and Ann found it/)).toBeInTheDocument();
    await act(() => vi.advanceTimersByTimeAsync(10_000));
    expect(await screen.findByRole("heading", { name: "You win! 🎉" })).toBeInTheDocument();
    expect(screen.getByText("3 words · 1 rare")).toBeInTheDocument();
    expect(screen.getByText("2 words")).toBeInTheDocument();
    expect(screen.getByText(/Bob and you found the best word/)).toBeInTheDocument();
    expect(screen.getByText("Nobody found")).toBeInTheDocument();
  });

  it("carries on, without counting anything twice, when the room sends an update mid-reveal (a reconnect, say)", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    sessionStorage.clear();
    localStorage.setItem("ballpark:name", JSON.stringify("Ann"));
    renderApp("/dibs?room=KQTR");
    const ws = await inRoom(over);
    const score = (name: string) => screen.getByText(name, { selector: "li > span" }).closest("li")!.querySelector("b")!.textContent;
    await act(() => vi.advanceTimersByTimeAsync(1_000));
    expect([score("Ann"), score("Bob")]).toEqual(["0", "2"]);
    // The same round again, in fresh lists (as after a reconnect).
    act(() => ws.receive({ type: "state", you: "p1", room: { ...over, claims: [...over.claims], players: [...over.players] } }));
    await act(() => vi.advanceTimersByTimeAsync(600));
    expect([score("Ann"), score("Bob")]).toEqual(["4", "2"]);
    await act(() => vi.advanceTimersByTimeAsync(2_400));
    expect([score("Ann"), score("Bob")]).toEqual(["4", "22"]);
  });

  it("lets only the host skip, for everyone, and doesn't play again after a reload", async () => {
    sessionStorage.clear();
    localStorage.setItem("ballpark:name", JSON.stringify("Ann"));
    const { user, unmount } = renderApp("/dibs?room=KQTR");
    const ws = await inRoom(over);
    // Ann is the host: Skip asks the room, which tells everyone.
    await user.click(screen.getByRole("button", { name: "Skip" }));
    expect(ws.messages.at(-1)).toEqual({ type: "skipReveal" });
    expect(screen.getByText("Time's up! Here's who got what")).toBeInTheDocument();
    sounds();
    ws.receive({ type: "state", you: "p1", room: { ...over, revealSkipped: true } });
    expect(await screen.findByRole("heading", { name: "Bob wins! 🎉" })).toBeInTheDocument();
    // Skipping still ends on the winner's sound, the one the reveal ends with.
    expect(sounds()).toEqual(["winner"]);
    unmount();
    renderApp("/dibs?room=KQTR");
    await inRoom({ ...over, revealSkipped: true });
    expect(screen.getByRole("heading", { name: "Bob wins! 🎉" })).toBeInTheDocument();
    // Coming back to it later, the reveal never showed, so no sound.
    expect(sounds()).toEqual([]);
    expect(screen.queryByText("Time's up! Here's who got what")).not.toBeInTheDocument();
  });

  it("steps aside when the room's opened in another tab, until you take it back", async () => {
    localStorage.setItem("ballpark:name", JSON.stringify("Ann"));
    const { user } = renderApp("/dibs?room=KQTR");
    const ws = await inRoom(over);
    act(() => ws.drop(4001));
    expect(screen.getByText("This game is open in another tab.")).toBeInTheDocument();
    const sockets = FakeWebSocket.all.length;
    await user.click(screen.getByRole("button", { name: "Play here" }));
    expect(FakeWebSocket.all).toHaveLength(sockets + 1);
    expect(screen.queryByText("This game is open in another tab.")).not.toBeInTheDocument();
  });

  it("doesn't offer the speed or Skip to anyone but the host", async () => {
    sessionStorage.clear();
    localStorage.setItem("ballpark:name", JSON.stringify("Bob"));
    renderApp("/dibs?room=KQTR");
    await inRoom(over, "p2");
    expect(screen.getByText("Time's up! Here's who got what")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Skip" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Fast" })).not.toBeInTheDocument();
  });

  it("lets the host set the reveal to Fast and back, for everyone", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    sessionStorage.clear();
    localStorage.setItem("ballpark:name", JSON.stringify("Ann"));
    const { user } = renderApp("/dibs?room=KQTR");
    const ws = await inRoom(over);
    const started = Date.now();
    const score = (name: string) => screen.getByText(name, { selector: "li > span" }).closest("li")!.querySelector("b")!.textContent;
    // Normal is chosen to begin with. Fast asks the room, which tells everyone.
    expect(screen.getByRole("button", { name: "Normal" })).toHaveAttribute("aria-pressed", "true");
    await user.click(screen.getByRole("button", { name: "Normal" })); // already chosen: nothing to send
    await user.click(screen.getByRole("button", { name: "Fast" }));
    expect(ws.messages.at(-1)).toEqual({ type: "revealSpeed", fast: true });
    expect(ws.messages.filter((m) => (m as { type: string }).type === "revealSpeed")).toHaveLength(1);
    ws.receive({ type: "state", you: "p1", room: { ...over, revealFast: true } });
    expect(screen.getByRole("button", { name: "Fast" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Normal" })).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByRole("button", { name: "Skip" })).toBeInTheDocument();
    // Twice as fast: GOAT is in by 1.1 seconds (1.6 at the usual speed)…
    await act(() => vi.advanceTimersByTimeAsync(started + 1_100 - Date.now()));
    expect([score("Ann"), score("Bob")]).toEqual(["4", "2"]);
    // …and the whole reveal takes about 3.6 seconds, not 6.8.
    await act(() => vi.advanceTimersByTimeAsync(started + 3_000 - Date.now()));
    expect(screen.queryByRole("heading", { name: "Bob wins! 🎉" })).toBeNull();
    await act(() => vi.advanceTimersByTimeAsync(1_000));
    expect(screen.getByRole("heading", { name: "Bob wins! 🎉" })).toBeInTheDocument();
  });

  it("ends everyone's reveal when the host skips, without a word's chime after it", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    sessionStorage.clear();
    localStorage.setItem("ballpark:name", JSON.stringify("Bob"));
    renderApp("/dibs?room=KQTR");
    const ws = await inRoom(over, "p2");
    const started = Date.now();
    expect(screen.getByText("Time's up! Here's who got what")).toBeInTheDocument();
    // CAT, the first word, starts after half a second, its 3 letters 70ms apart. The host skips while its last letter
    // is tracing, just before its theme-word chime.
    await act(() => vi.advanceTimersByTimeAsync(started + 675 - Date.now()));
    sounds();
    ws.receive({ type: "state", you: "p2", room: { ...over, revealSkipped: true } });
    expect(await screen.findByRole("heading", { name: "You win! 🎉" })).toBeInTheDocument();
    await act(() => vi.advanceTimersByTimeAsync(3_000));
    expect(sounds()).toEqual(["winner"]);
  });
});

describe("the last seconds of a round", () => {
  /** The sounds played over the round's last 6 seconds, a second at a time (with `screens` TVs showing the room). */
  async function lastSeconds(screens: number): Promise<string[]> {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    localStorage.setItem("ballpark:name", JSON.stringify("Ann"));
    renderApp("/dibs?room=KQTR");
    await inRoom(view({ phase: "playing", grid: GRID, startsAt: Date.now() - 54_000, deadline: Date.now() + 6_000, screens }));
    sounds();
    for (let i = 0; i < 7; i++) await act(() => vi.advanceTimersByTimeAsync(1_000));
    return sounds();
  }

  it("ticks for each of the last 5 seconds, a double tick for the last, then time's up", async () => {
    expect(await lastSeconds(0)).toEqual(["tick", "tick", "tick", "tick", "tickLast", "timesUp"]);
  });

  it("leaves the ticks to the TV when there is one", async () => {
    expect(await lastSeconds(1)).toEqual([]);
  });
});

describe("with a TV showing the room", () => {
  it("tells the host when a TV's connected, and lets the host disconnect it", async () => {
    localStorage.setItem("ballpark:name", JSON.stringify("Ann"));
    const { user } = renderApp("/dibs?room=KQTR");
    const ws = await inRoom(view());
    expect(screen.queryByText("TV connected")).toBeNull();
    act(() => ws.receive({ type: "state", you: "p1", room: view({ screens: 1 }) }));
    expect(screen.getByText("TV connected")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Disconnect TV" }));
    expect(ws.messages).toEqual([{ type: "dropScreens" }]);
  });

  it("leaves the countdown's sounds to the TV, but still plays your words'", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    localStorage.setItem("ballpark:name", JSON.stringify("Ann"));
    const { user } = renderApp("/dibs?room=KQTR");
    sounds();
    await inRoom(view({ phase: "playing", grid: GRID, startsAt: Date.now() + 3_000, deadline: Date.now() + 63_000, screens: 1 }));
    await act(() => vi.advanceTimersByTimeAsync(3_500));
    expect(sounds()).not.toContain("tick");
    await user.keyboard("cat{Enter}");
    expect(sounds()).toContain("themeWord:3");
  });

  it("waits while the TV plays the reveal, and shows the standings when it's done, in step with it", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    sessionStorage.clear();
    localStorage.setItem("ballpark:name", JSON.stringify("Ann"));
    renderApp("/dibs?room=KQTR");
    const claims = [
      { word: "dogs", by: "p2", points: 20, theme: true, hidden: true },
      { word: "cat", by: "p1", points: 2, theme: true, hidden: false },
    ];
    const over = view({
      phase: "over",
      grid: GRID,
      claims,
      players: [
        { ...ANN, score: 2 },
        { ...BOB, score: 20 },
      ],
      screens: 1,
    });
    const ws = await inRoom(over);
    expect(screen.getByText("Time's up! Watch the TV for who got what.")).toBeInTheDocument();
    // The host can still skip it (for everyone, TV included).
    expect(screen.getByRole("button", { name: "Skip" })).toBeInTheDocument();
    // The TV's reveal should take about 6 seconds (a word, then the best word, and the rest), but a TV runs behind:
    // the phone waits for it to say it's done, not for the clock.
    await act(() => vi.advanceTimersByTimeAsync(6_800));
    expect(screen.queryByRole("heading", { name: "Bob wins! 🎉" })).toBeNull();
    act(() => ws.receive({ type: "state", you: "p1", room: { ...over, revealDone: true } }));
    expect(screen.getByRole("heading", { name: "Bob wins! 🎉" })).toBeInTheDocument();
    expect(sounds()).not.toContain("winner");
  });

  it("moves on without the TV if it never says the reveal's done, a few seconds after it should have", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    sessionStorage.clear();
    localStorage.setItem("ballpark:name", JSON.stringify("Ann"));
    renderApp("/dibs?room=KQTR");
    await inRoom(
      view({
        phase: "over",
        grid: GRID,
        claims: [
          { word: "dogs", by: "p2", points: 20, theme: true, hidden: true },
          { word: "cat", by: "p1", points: 2, theme: true, hidden: false },
        ],
        players: [
          { ...ANN, score: 2 },
          { ...BOB, score: 20 },
        ],
        screens: 1,
      }),
    );
    // About 6 seconds of reveal, and 5 more for the TV to say so.
    await act(() => vi.advanceTimersByTimeAsync(10_500));
    expect(screen.queryByRole("heading", { name: "Bob wins! 🎉" })).toBeNull();
    await act(() => vi.advanceTimersByTimeAsync(1_000));
    expect(screen.getByRole("heading", { name: "Bob wins! 🎉" })).toBeInTheDocument();
  });

  it("waits half as long for the rest of the TV's reveal once the host speeds it up", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    sessionStorage.clear();
    localStorage.setItem("ballpark:name", JSON.stringify("Ann"));
    const { user } = renderApp("/dibs?room=KQTR");
    const over = view({
      phase: "over",
      grid: GRID,
      claims: [
        { word: "dogs", by: "p2", points: 20, theme: true, hidden: true },
        { word: "cat", by: "p1", points: 2, theme: true, hidden: false },
      ],
      players: [
        { ...ANN, score: 2 },
        { ...BOB, score: 20 },
      ],
      screens: 1,
    });
    const ws = await inRoom(over);
    const started = Date.now();
    // The TV's reveal takes 6.06 seconds. A second in, the host speeds it up: the other 5.06 take 2.53. (With no word
    // from the TV, the phone moves on 5 seconds after that.)
    await act(() => vi.advanceTimersByTimeAsync(1_000));
    await user.click(screen.getByRole("button", { name: "Fast" }));
    expect(ws.messages).toEqual([{ type: "revealSpeed", fast: true }]);
    act(() => ws.receive({ type: "state", you: "p1", room: { ...over, revealFast: true } }));
    expect(screen.getByRole("button", { name: "Fast" })).toHaveAttribute("aria-pressed", "true");
    await act(() => vi.advanceTimersByTimeAsync(started + 8_300 - Date.now()));
    expect(screen.queryByRole("heading", { name: "Bob wins! 🎉" })).toBeNull();
    await act(() => vi.advanceTimersByTimeAsync(started + 9_000 - Date.now()));
    expect(screen.getByRole("heading", { name: "Bob wins! 🎉" })).toBeInTheDocument();
  });

  it("starts the TV's reveal at the room's speed, and waits twice as long for the rest when set back to Normal", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    sessionStorage.clear();
    localStorage.setItem("ballpark:name", JSON.stringify("Ann"));
    const { user } = renderApp("/dibs?room=KQTR");
    const over = view({
      phase: "over",
      grid: GRID,
      claims: [
        { word: "dogs", by: "p2", points: 20, theme: true, hidden: true },
        { word: "cat", by: "p1", points: 2, theme: true, hidden: false },
      ],
      players: [
        { ...ANN, score: 2 },
        { ...BOB, score: 20 },
      ],
      revealFast: true,
      screens: 1,
    });
    const ws = await inRoom(over);
    const started = Date.now();
    // Fast from the last round, the TV's reveal takes 3.03 seconds. A second in, the host sets it back to Normal: the
    // other 2.03 take 4.06. (With no word from the TV, the phone moves on 5 seconds after that.)
    expect(screen.getByRole("button", { name: "Fast" })).toHaveAttribute("aria-pressed", "true");
    await act(() => vi.advanceTimersByTimeAsync(1_000));
    await user.click(screen.getByRole("button", { name: "Normal" }));
    expect(ws.messages).toEqual([{ type: "revealSpeed", fast: false }]);
    act(() => ws.receive({ type: "state", you: "p1", room: { ...over, revealFast: false } }));
    await act(() => vi.advanceTimersByTimeAsync(started + 9_700 - Date.now()));
    expect(screen.queryByRole("heading", { name: "Bob wins! 🎉" })).toBeNull();
    await act(() => vi.advanceTimersByTimeAsync(started + 10_400 - Date.now()));
    expect(screen.getByRole("heading", { name: "Bob wins! 🎉" })).toBeInTheDocument();
  });
});

describe("the TV page, with a Dibs room", () => {
  it("in Share, says so in the lobby, counts a word for everyone who found it, and shows who found how many", async () => {
    const { ws } = await showOnTv("dibs");
    const share = { mode: "share", size: 5, seconds: 120 } as const;
    const show = (room: Partial<RoomView>) =>
      act(() => ws.receive({ type: "state", you: "", room: view({ screens: 1, settings: share, ...room }) }));
    show({});
    expect(screen.getByText("Waiting for Ann to start · 5×5 grid · 2 min · everyone scores what they find")).toBeInTheDocument();
    const claims = [
      { word: "cats", by: "p2", also: ["p1"], points: 6, theme: true, hidden: false },
      { word: "rat", by: "p2", points: 2, theme: true, hidden: false },
    ];
    show({ phase: "playing", grid: GRID, startsAt: Date.now() - 500, deadline: Date.now() + 59_500, claims });
    const counts = within(screen.getByRole("list", { name: "Words so far" }));
    expect(counts.getAllByRole("listitem").map((li) => li.textContent)).toEqual(["Bob2", "Ann1"]);
    show({
      phase: "over",
      grid: GRID,
      claims: [claims[0], { ...claims[1], points: 4, rare: true }],
      players: [
        { ...ANN, score: 6 },
        { ...BOB, score: 10 },
      ],
      missed: [{ word: "bird", points: 4, theme: true }],
      revealSkipped: true,
    });
    expect(await screen.findByText("2 words · 1 rare", undefined, { timeout: 3_000 })).toBeInTheDocument();
    expect(screen.getByText("1 word")).toBeInTheDocument();
    expect(screen.getByText("Nobody found")).toBeInTheDocument();
  });

  it("shows its lobby, the round's word counts, the reveal and the standings", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const { ws } = await showOnTv("dibs");
    expect(FakeWebSocket.all).toHaveLength(1);
    // Its sounds are recorded as soon as it opens, so the reveal's quick run of letters plays from recordings.
    expect(vi.mocked(prepare)).toHaveBeenCalledWith(TV_SOUNDS);
    expect(ws.params.get("screen")).toBe("1");
    const show = (room: Partial<RoomView>) => act(() => ws.receive({ type: "state", you: "", room: view({ screens: 1, ...room }) }));
    show({});
    expect(screen.getByText("Scan the QR code")).toBeInTheDocument();
    expect(screen.getByText("Waiting for Ann to start · 5×5 grid · 2 min · a surprise theme")).toBeInTheDocument();
    // Music the whole time…
    expect(vi.mocked(startMusic).mock.calls).toEqual([["musicBox", 0]]);
    vi.mocked(startMusic).mockClear();

    // The countdown (with no music), with a tick each second, then the grid and how many words each player has
    // (never which).
    sounds();
    show({ phase: "playing", grid: GRID, startsAt: Date.now() + 2_000, deadline: Date.now() + 62_000 });
    expect(screen.getByText("This round's theme")).toBeInTheDocument();
    expect(vi.mocked(stopMusic)).toHaveBeenCalled();
    await act(() => vi.advanceTimersByTimeAsync(1_000));
    await act(() => vi.advanceTimersByTimeAsync(1_500));
    expect(sounds()).toEqual(["tick", "tick", "start"]);
    // …back on just after the "start" notes.
    expect(vi.mocked(startMusic).mock.calls).toEqual([["musicBox", 0.5]]);
    show({
      phase: "playing",
      grid: GRID,
      startsAt: Date.now() - 500,
      deadline: Date.now() + 59_500,
      claims: [
        { word: "cats", by: "p2", points: 6, theme: true, hidden: false },
        { word: "rat", by: "p2", points: 2, theme: true, hidden: false },
        { word: "fish", by: "p1", points: 4, theme: true, hidden: false },
      ],
    });
    const counts = within(screen.getByRole("list", { name: "Words so far" }));
    expect(counts.getAllByRole("listitem").map((li) => li.textContent)).toEqual(["Bob2", "Ann1"]);
    expect(screen.queryByText("cats", { exact: false })).toBeNull();
    expect(screen.getByRole("timer", { name: "Time left" })).toHaveTextContent(/^(1:00|0:59)$/);

    // The round ends: "Time's up!", then the reveal plays here, then the standings.
    const claims = [
      { word: "dogs", by: "p2", points: 20, theme: true, hidden: true },
      { word: "fish", by: "p1", points: 4, theme: true, hidden: false },
    ];
    show({
      phase: "over",
      grid: GRID,
      claims,
      players: [
        { ...ANN, score: 4 },
        { ...BOB, score: 20 },
      ],
      hiddenBy: "p2",
    });
    await act(() => vi.advanceTimersByTimeAsync(300));
    expect(screen.getByText("Time's up!")).toBeInTheDocument();
    await act(() => vi.advanceTimersByTimeAsync(1_200));
    expect(screen.getByText("Time's up! Here's who got what")).toBeInTheDocument();
    // The music carries on through the reveal, quieter.
    expect(vi.mocked(startMusic)).toHaveBeenCalledTimes(1);
    expect(vi.mocked(setMusicLevel)).toHaveBeenLastCalledWith(0.7);
    await act(() => vi.advanceTimersByTimeAsync(9_000));
    expect(screen.getByRole("heading", { name: "Bob wins! 🎉" })).toBeInTheDocument();
    expect(vi.mocked(setMusicLevel)).toHaveBeenLastCalledWith(1);
    expect(screen.getByText("Waiting for Ann to start the next game…")).toBeInTheDocument();
    expect(screen.getByText(/Bob found the best word:/)).toBeInTheDocument();
    // The only thing it ever sends (heartbeats aside): its reveal's done, so phones show the standings with it.
    expect(ws.messages).toEqual([{ type: "revealDone" }]);

    // The host disconnects it: back to the games.
    act(() => ws.receive({ type: "error", error: "kicked" }));
    expect(await screen.findByText("The host disconnected this TV.")).toBeInTheDocument();
  });

  it("plays the reveal twice as fast once the host speeds it up", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const { ws } = await showOnTv("dibs");
    const started = Date.now();
    act(() =>
      ws.receive({
        type: "state",
        you: "",
        room: view({
          phase: "over",
          grid: GRID,
          claims: [
            { word: "dogs", by: "p2", points: 20, theme: true, hidden: true },
            { word: "cat", by: "p1", points: 2, theme: true, hidden: false },
          ],
          players: [
            { ...ANN, score: 2 },
            { ...BOB, score: 20 },
          ],
          revealFast: true,
          screens: 1,
        }),
      }),
    );
    expect(screen.getByText("Time's up! Here's who got what")).toBeInTheDocument();
    // About 3 seconds, not 6.
    await act(() => vi.advanceTimersByTimeAsync(started + 4_000 - Date.now()));
    expect(screen.queryByText("Time's up! Here's who got what")).toBeNull();
    expect(screen.getByText("Waiting for Ann to start the next game…")).toBeInTheDocument();
  });

  it("starts a new room here, which waits for players", async () => {
    api({ "POST /api/dibs/rooms": { code: "NEWR" } });
    const { user } = renderApp("/tv");
    // Every game at once, each a card that makes its room. The remote's first arrow goes to the first game, and
    // pointing at a card with the mouse picks it, as the remote does.
    const card = (name: string) => screen.getByRole("button", { name, description: "Create room" });
    expect(["Slice", "Ballpark", "Dibs", "Offside"].map(card)).toHaveLength(4);
    expect(card("Slice")).toHaveAttribute("data-arrow-start");
    await user.hover(card("Offside"));
    expect(card("Offside")).toHaveFocus();
    await user.click(card("Dibs"));
    expect(calls.map((c) => `${c.method} ${c.path}`)).toContain("POST /api/dibs/rooms");
    await waitFor(() => expect(FakeWebSocket.last()?.path).toBe("/api/dibs/rooms/NEWR/ws"));
    // Not in the address: a reload goes back to the games, for a new room.
    expect(location.current).toBe("/tv");
    const ws = FakeWebSocket.last();
    ws.accept();
    act(() => ws.receive({ type: "state", you: "", room: view({ code: "NEWR", players: [], screens: 1 }) }));
    expect(screen.getByText("Waiting for players · 5×5 grid · 2 min · a surprise theme")).toBeInTheDocument();
  });
});
