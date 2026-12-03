// Offside's screens: the home card, picking a Daily team (a pick at a time, going offside), saving it, and the results
// (Top % first, your team, and the best possible team underneath).
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { showOnTv } from "../../test/tv";
import { BEST_MS, varMs } from "./lib/var";
import { location, renderApp } from "../../test/render";
import { FakeWebSocket } from "../../test/socket";
import type { RoomView } from "./protocol";
import { api, calls, type ApiCall } from "../../test/api";
import { dailyDay } from "../../lib/daily/daily";
import type { DailyResults, DailyToday, OffsideGameResult } from "../../lib/apiTypes";
import { PLAYERS } from "./data";
import { OFFSIDE_DAILY_INFO } from "./lib/api";
import { play } from "../../lib/sound";

// Sound effects: recorded rather than played, to check which one each moment gets.
vi.mock("../../lib/sound", async (original) => ({
  ...(await original<typeof import("../../lib/sound")>()),
  play: vi.fn<typeof import("../../lib/sound").play>(),
}));

const day = dailyDay();
const QUESTION = { id: "goals-titles-2", most: "goals", limited: "titles", limit: 2 };
const todayInfo = (play: DailyToday["play"] = null, streak = 0): DailyToday => ({
  day,
  number: 3,
  nextAt: Date.now() + 3 * 3600_000,
  players: 120,
  play,
  streak,
});
/** A player by name, and their id (what's saved and sent). */
const player = (name: string) => PLAYERS.find((p) => p.name === name)!;
const id = (name: string) => player(name).id;

afterEach(() => localStorage.clear());

/** Type a name in the search box and add them (Enter fills in the suggestion, Enter again adds it). */
async function pick(name: string) {
  const box = await screen.findByRole("combobox");
  fireEvent.change(box, { target: { value: name } });
  fireEvent.keyDown(box, { key: "Enter" });
  fireEvent.submit(box.closest("form")!);
}

describe("the home screen", () => {
  it("shows today's lineup and Play, but not its question until you've started", async () => {
    api({
      "GET /api/offside/daily": todayInfo(null, 2),
      [`GET /api/offside/daily/${day}/question`]: { question: QUESTION, number: 3 },
    });
    renderApp("/offside");
    expect(document.title).toBe("Offside · Yak Pack");
    expect(await screen.findByRole("heading", { name: "Daily lineup #3" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Play" })).toHaveAttribute("href", `/offside/daily/${day}`);
    expect(screen.getByRole("link", { name: "Past lineups →" })).toHaveAttribute("href", "/offside/past-lineups");
    // The streak, but not how many played (no room on a phone).
    expect(screen.getByText("🔥 2-day streak")).toBeInTheDocument();
    expect(screen.queryByText(/played today/)).toBeNull();
    expect(screen.queryByText("Most league goals")).toBeNull();
    expect(calls.some((c) => c.path.endsWith("/question"))).toBe(false);
  });

  it("shows the question once you've started", async () => {
    api({
      "GET /api/offside/daily": todayInfo({ total: null, finished: false, top: null }),
      [`GET /api/offside/daily/${day}/question`]: { question: QUESTION, number: 3 },
    });
    renderApp("/offside");
    expect(await screen.findByText("Max 2 league titles")).toBeInTheDocument();
    expect(screen.getByText("Most league goals")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Keep picking" })).toBeInTheDocument();
  });

  it("shows your score and Top % once you've played", async () => {
    api({
      "GET /api/offside/daily": todayInfo({ total: 1143, finished: true, top: 8 }),
      [`GET /api/offside/daily/${day}/question`]: { question: QUESTION, number: 3 },
    });
    renderApp("/offside");
    // Just the number: the question's chips say what it counts.
    expect((await screen.findByText("Top 8%")).parentElement!.textContent).toBe("1,143 Top 8%");
    expect(screen.queryByText(/1143 league goals/)).toBeNull();
    expect(screen.getByRole("link", { name: "See results" })).toBeInTheDocument();
  });
});

describe("playing the Daily", () => {
  it("adds players one at a time, shows their numbers, warns when you go offside, and saves the team", async () => {
    let saved: unknown = null;
    api({
      [`POST /api/offside/daily/${day}/start`]: { question: QUESTION, number: 3 },
      [`GET /api/offside/daily/${day}/results`]: () =>
        saved
          ? { status: "finished", day, number: 3, total: 0, counts: [[0, 1]], items: [], gameId: null }
          : { status: "not_played", day, number: 3 },
      [`POST /api/offside/daily/${day}/finish`]: (c: ApiCall) => {
        saved = c.body;
        return { gameId: "g_1", total: 0 };
      },
    });
    renderApp(`/offside/daily/${day}`);
    expect(await screen.findByRole("heading", { name: "Most league goals" })).toBeInTheDocument();
    expect(screen.getByText("Max 2 league titles")).toBeInTheDocument();

    await pick("Harry Kane");
    expect(await screen.findByText("Harry Kane")).toBeInTheDocument();
    // Numbers under column headings that say what they are.
    expect(screen.getByText("goals")).toBeInTheDocument();
    expect(screen.getByText("311")).toBeInTheDocument();
    // The same player twice: refused.
    await pick("Harry Kane");
    expect(await screen.findByText("Already in your team.")).toBeInTheDocument();

    await pick("Antoine Griezmann");
    expect(await screen.findByText("Antoine Griezmann")).toBeInTheDocument();
    // Messi's 7 titles would take the team over the limit of 2: he's offside and scores nothing, and his titles don't count.
    await pick("Lionel Messi");
    expect(await screen.findByRole("alert")).toHaveTextContent("🚩 Offside! Lionel Messi scores nothing");
    expect(screen.getByText("2 / 2")).toBeInTheDocument();
    expect(screen.getByText("327").className).toMatch(/pickVoid/);
    expect(screen.getByText("327").nextElementSibling!.className).toMatch(/pickLimitedOver/);
    // The toast goes after a moment; the rule stays as it was.
    await waitFor(() => expect(screen.queryByRole("alert")).toBeNull(), { timeout: 3000 });
    expect(screen.getByText("Max 2 league titles")).toBeInTheDocument();
    // Each pick is kept, so a reload carries on.
    expect(JSON.parse(localStorage.getItem(`offside:daily:${day}`)!)).toEqual(["Harry Kane", "Antoine Griezmann", "Lionel Messi"].map(id));

    await pick("Ciro Immobile");
    await pick("Pierre-Emerick Aubameyang");
    const team = ["Harry Kane", "Antoine Griezmann", "Lionel Messi", "Ciro Immobile", "Pierre-Emerick Aubameyang"];
    await waitFor(() => expect(saved).toEqual({ picks: team.map(id) }));
    expect(localStorage.getItem(`offside:daily:${day}`)).toBeNull();
  });

  it("with a filter, lists everyone, but a pick that doesn't fit is offside and counts for nothing", async () => {
    api({
      [`POST /api/offside/daily/${day}/start`]: { question: { id: "goals-only-spanish", most: "goals", filter: "spanish" }, number: 3 },
      [`GET /api/offside/daily/${day}/results`]: { status: "in_progress", day, number: 3 },
    });
    renderApp(`/offside/daily/${day}`);
    expect((await screen.findByText("Spanish players only")).textContent).toBe("🇪🇸 Spanish players only");
    await pick("Iago Aspas");
    expect(await screen.findByText("Iago Aspas")).toBeInTheDocument();
    // The filter's column: what each pick is.
    expect(screen.getByText("Nation")).toBeInTheDocument();
    expect(screen.getAllByText("🇪🇸")).toHaveLength(2);
    await pick("Lionel Messi");
    expect(await screen.findByRole("alert")).toHaveTextContent("🚩 Offside! Lionel Messi scores nothing");
    await waitFor(() => expect(screen.queryByRole("alert")).toBeNull(), { timeout: 3000 });
    expect(screen.getByText("🇦🇷").className).toMatch(/pickLimitedOver/);
    expect(screen.getByText("327").className).toMatch(/pickVoid/);
  });

  it("carries on where you left off after a reload", async () => {
    localStorage.setItem(`offside:daily:${day}`, JSON.stringify(["Harry Kane", "Antoine Griezmann"].map(id)));
    api({
      [`POST /api/offside/daily/${day}/start`]: { question: QUESTION, number: 3 },
      [`GET /api/offside/daily/${day}/results`]: { status: "in_progress", day, number: 3 },
    });
    renderApp(`/offside/daily/${day}`);
    expect(await screen.findByText("Antoine Griezmann")).toBeInTheDocument();
    expect(screen.getByRole("combobox")).toHaveAttribute("placeholder", "Pick your 3rd player…");
    expect(calls.some((c) => c.path.endsWith("/finish"))).toBe(false);
  });
});

describe("the results", () => {
  // A finished Daily: 1143 goals, with `used` titles (the limit is 2), which picks were offside, and the score.
  function showResults(used: number, score: number, offsidePicks = [false, false, false, false, false]) {
    const picks = ["Harry Kane", "Antoine Griezmann", "Ciro Immobile", "Pierre-Emerick Aubameyang", "Alexandre Lacazette"].map(player);
    const best = ["Alexandre Lacazette", "Ciro Immobile", "Harry Kane", "Pierre-Emerick Aubameyang", "Wissam Ben Yedder"].map(player);
    api({
      [`GET /api/offside/daily/${day}/results`]: {
        status: "finished",
        day,
        number: 3,
        total: 1143,
        counts: [
          [500, 30],
          [1143, 2],
        ],
        items: [{ id: QUESTION.id, title: "Most league goals, max 2 league titles", score: 1143, counts: [[1143, 2]] }],
        gameId: "g_9",
      } satisfies DailyResults,
      "GET /api/games/g_9": {
        id: "g_9",
        gameType: "offside",
        mode: "daily",
        day,
        number: 3,
        finishedAt: Date.now(),
        isYou: true,
        question: { id: QUESTION.id, most: "goals", limited: "titles", limit: 2 },
        picks,
        total: 1143,
        used,
        score,
        offsidePicks,
        offside: offsidePicks.some(Boolean),
        best,
        bestScore: 1150,
      } satisfies OffsideGameResult,
    });
    renderApp(`/offside/daily/${day}`);
  }

  it("shows the score with Top % beside it, then your team and the best possible team", async () => {
    showResults(2, 1143);
    // Just the number, with Top % beside it: the question's chips say what it counts.
    const [pill] = await screen.findAllByText(/^Top \d+%$/);
    expect(pill.parentElement!.textContent).toMatch(/^1,143Top \d+%$/);
    expect(await screen.findByText("Your team")).toBeInTheDocument();
    expect(screen.getByText("Best possible team")).toBeInTheDocument();
    expect(screen.getByText("Total").nextElementSibling!.textContent).toBe("1,143");
  });

  it("strikes through offside picks and leaves them out of the total", async () => {
    // Griezmann's pick would have gone over the limit (say): his 191 goals count for nothing.
    showResults(2, 952, [false, true, false, false, false]);
    expect((await screen.findByText("191")).className).toMatch(/pickVoid/);
    expect(screen.getByText("Total").nextElementSibling!.textContent).toBe("952");
    expect(screen.queryByText("−191")).toBeNull();
  });

  it("shares a square per pick, with a flag for an offside one, and no numbers or names", async () => {
    showResults(2, 952, [false, true, false, false, false]);
    const r = { status: "finished", day, number: 3, total: 952, counts: [], items: [], gameId: "g_9" } satisfies DailyResults;
    // Griezmann is offside; the rest are all at least 75% of the best team's average pick.
    expect(await OFFSIDE_DAILY_INFO.shareText!(r, 8)).toEqual(["Offside #3 · Top 8%", "🟩🚩🟩🟩🟩"]);
  });
});

// ── A room with friends ──────────────────────────────────────────────────

const ANN = { id: "p1", name: "Ann", isHost: true, connected: true, score: 0, answered: false, color: 0 };
const BOB = { id: "p2", name: "Bob", isHost: false, connected: true, score: 0, answered: false, color: 1 };
const view = (over: Partial<RoomView> = {}): RoomView => ({
  code: "KQTR",
  phase: "lobby",
  settings: { questions: 5, seconds: 30 },
  players: [ANN, BOB],
  index: 0,
  count: 5,
  question: null,
  deadline: null,
  answers: [],
  best: null,
  gameId: null,
  screens: 0,
  revealDone: false,
  ...over,
});
const Q = { id: "goals-titles-0", most: "goals" as const, limited: "titles" as const, limit: 0 };

async function inRoom(room: RoomView, you = "p1"): Promise<FakeWebSocket> {
  await waitFor(() => expect(FakeWebSocket.all.length).toBeGreaterThan(0));
  const ws = FakeWebSocket.last();
  ws.accept();
  ws.receive({ type: "welcome", playerId: you, token: "tok" });
  ws.receive({ type: "state", room, you });
  return ws;
}

describe("a room with friends", () => {
  it("follows a room that's switched from Ballpark, saying who switched, and can switch on", async () => {
    localStorage.setItem("ballpark:name", JSON.stringify("Bob"));
    renderApp("/ballpark?room=KQTR");
    await waitFor(() => expect(FakeWebSocket.all.length).toBeGreaterThan(0));
    const old = FakeWebSocket.last();
    old.accept();
    act(() => old.receive({ type: "moved", game: "offside", code: "KQTR", by: "Ann" }));
    await waitFor(() => expect(location.current).toBe("/offside?room=KQTR"));
    await waitFor(() => expect(FakeWebSocket.last()).not.toBe(old));
    const ws = await inRoom(view(), "p2");
    expect(ws.path).toBe("/api/offside/rooms/KQTR/ws");
    expect(screen.getByRole("status")).toHaveTextContent("Ann switched to Offside.");
    // Only the host can change the game.
    expect(screen.getByRole("region", { name: "Game" })).toHaveTextContent("Offside");
    expect(screen.queryByRole("button", { name: "Change" })).toBeNull();
    act(() =>
      ws.receive({
        type: "state",
        you: "p2",
        room: view({
          players: [
            { ...ANN, isHost: false },
            { ...BOB, isHost: true },
          ],
        }),
      }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Change" }));
    const card = within(screen.getByRole("dialog", { name: "Pick a game" }));
    expect(card.getByRole("button", { name: /Offside/ })).toHaveAttribute("aria-pressed", "true");
  });

  it("lets the host pick the questions and time, and start", async () => {
    localStorage.setItem("ballpark:name", JSON.stringify("Ann"));
    const { user } = renderApp("/offside?room=KQTR");
    const ws = await inRoom(view());
    expect(FakeWebSocket.last().path).toBe("/api/offside/rooms/KQTR/ws");
    expect(screen.getByText("KQTR", { selector: "p" })).toBeInTheDocument();
    expect(screen.getByText("Players (2/8)")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "10" }));
    await user.click(screen.getByRole("button", { name: "60s" }));
    expect(screen.getByRole("button", { name: "Unlimited" })).toHaveTextContent("∞");
    await user.click(screen.getByRole("button", { name: "Unlimited" }));
    await user.click(screen.getByRole("button", { name: "Start game" }));
    expect(ws.messages).toEqual([
      { type: "settings", settings: { questions: 10 } },
      { type: "settings", settings: { seconds: 60 } },
      { type: "settings", settings: { seconds: 0 } },
      { type: "start" },
    ]);
  });

  it("shows no clock with no time limit", async () => {
    localStorage.setItem("ballpark:name", JSON.stringify("Ann"));
    renderApp("/offside?room=KQTR");
    await inRoom(view({ phase: "question", question: Q, settings: { questions: 5, seconds: 0 } }));
    expect(screen.getByText("Round 1 of 5")).toBeInTheDocument();
    expect(screen.queryByText(/^0:\d\d$/)).toBeNull();
  });

  it("sends your pick, shows who's answered, then everyone's picks and points, and the standings", async () => {
    localStorage.setItem("ballpark:name", JSON.stringify("Ann"));
    const { user } = renderApp("/offside?room=KQTR");
    const asking = view({ phase: "question", question: Q, deadline: Date.now() + 20_000 });
    const ws = await inRoom(asking);
    expect(screen.getByRole("heading", { name: "Most league goals" })).toBeInTheDocument();
    expect(screen.getByText("Max 0 league titles")).toBeInTheDocument();
    expect(screen.getByText("Round 1 of 5")).toBeInTheDocument();

    await pick("Pierre-Emerick Aubameyang");
    expect(ws.messages.at(-1)).toEqual({ type: "answer", pick: id("Pierre-Emerick Aubameyang") });
    ws.receive({ type: "state", you: "p1", room: { ...asking, players: [{ ...ANN, answered: true }, BOB] } });
    expect(await screen.findByText("Pierre-Emerick Aubameyang")).toBeInTheDocument();
    expect(screen.getByText("You ✓")).toBeInTheDocument();
    // Your pick's numbers wait for the reveal, like everyone else's.
    expect(screen.queryByText(/224/)).toBeNull();

    const kane = { id: id("Pierre-Emerick Aubameyang"), name: "Pierre-Emerick Aubameyang", most: 224, limited: 0 };
    const rooney = { id: id("Lionel Messi"), name: "Lionel Messi", most: 327, limited: 7 };
    ws.receive({
      type: "state",
      you: "p1",
      room: view({
        phase: "reveal",
        question: Q,
        players: [{ ...ANN, score: 100 }, BOB],
        answers: [
          { playerId: "p1", pick: kane, points: 100 },
          { playerId: "p2", pick: rooney, points: 0 },
        ],
        best: kane,
      }),
    });
    expect(await screen.findByText("Lionel Messi")).toBeInTheDocument();
    expect(screen.getByText("🚩 Offside")).toBeInTheDocument();
    expect(screen.getByText("Best answer")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Next round" }));
    expect(ws.messages.at(-1)).toEqual({ type: "next" });

    ws.receive({
      type: "state",
      you: "p1",
      room: view({ phase: "over", question: Q, players: [{ ...ANN, score: 100 }, BOB], gameId: "g_3" }),
    });
    expect(await screen.findByRole("heading", { name: "You win! 🎉" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Every round and pick →" })).toHaveAttribute("href", "/offside/results/g_3");
    // From the room, the results page leads back to it.
    api({ "GET /api/games/g_3": { id: "g_3", gameType: "offside", mode: "friends", finishedAt: Date.now(), players: [], questions: [] } });
    await user.click(screen.getByRole("link", { name: "Every round and pick →" }));
    expect(await screen.findByRole("link", { name: "← Room KQTR" })).toHaveAttribute("href", "/offside?room=KQTR");
  });

  it("in a filter round, shows what each pick is, and marks one that doesn't fit offside", async () => {
    localStorage.setItem("ballpark:name", JSON.stringify("Ann"));
    renderApp("/offside?room=KQTR");
    const FQ = { id: "goals-only-spanish", most: "goals" as const, filter: "spanish" };
    const ws = await inRoom(view({ phase: "question", question: FQ, deadline: Date.now() + 20_000 }));
    expect(screen.getByText("Spanish players only").textContent).toBe("🇪🇸 Spanish players only");
    const torres = { id: id("Iago Aspas"), name: "Iago Aspas", most: 171 };
    const henry = { id: id("Lionel Messi"), name: "Lionel Messi", most: 327 };
    ws.receive({
      type: "state",
      you: "p1",
      room: view({
        phase: "reveal",
        question: FQ,
        answers: [
          { playerId: "p1", pick: torres, points: 100 },
          { playerId: "p2", pick: henry, points: 0 },
        ],
        best: torres,
      }),
    });
    expect(await screen.findByText("171 goals · 🇪🇸")).toBeInTheDocument();
    expect(screen.getByText("327 goals · 🇦🇷")).toBeInTheDocument();
    expect(screen.getAllByText("🚩 Offside")).toHaveLength(1);
    expect(screen.getByText("Iago Aspas · 171 league goals")).toBeInTheDocument();
  });

  it("shows a saved game with friends: the standings, and each question's picks", async () => {
    api({
      "GET /api/games/g_3": {
        id: "g_3",
        gameType: "offside",
        mode: "friends",
        finishedAt: Date.now(),
        players: [
          { name: "Ann", score: 100, place: 1, isYou: true },
          { name: "Bob", score: 0, place: 2, isYou: false },
        ],
        questions: [
          {
            question: Q,
            best: { id: id("Pierre-Emerick Aubameyang"), name: "Pierre-Emerick Aubameyang", most: 224, limited: 0 },
            answers: [
              {
                name: "Ann",
                pick: { id: id("Pierre-Emerick Aubameyang"), name: "Pierre-Emerick Aubameyang", most: 224, limited: 0 },
                points: 100,
              },
              { name: "Bob", pick: null, points: 0 },
            ],
          },
        ],
      },
    });
    renderApp("/offside/results/g_3");
    expect(await screen.findByText("Final standings")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "← Offside" })).toHaveAttribute("href", "/offside");
    expect(screen.getByText("No answer")).toBeInTheDocument();
    expect(screen.getByText(/Best answer: Pierre-Emerick Aubameyang/)).toBeInTheDocument();
  });
});

describe("on a TV", () => {
  const kane = { id: id("Pierre-Emerick Aubameyang"), name: "Pierre-Emerick Aubameyang", most: 224, limited: 0 };
  const rooney = { id: id("Lionel Messi"), name: "Lionel Messi", most: 327, limited: 7 };
  const answers = [
    { playerId: "p1", pick: kane, points: 100 },
    { playerId: "p2", pick: rooney, points: 0 },
  ];

  afterEach(() => vi.useRealTimers());

  it("shows the lobby, who's picked, then checks each pick like VAR, then the scoreboard and the winner", async () => {
    const { ws } = await showOnTv("offside");
    vi.mocked(play).mockClear();
    expect(ws.params.get("screen")).toBe("1");
    act(() => ws.receive({ type: "state", you: "", room: view({ screens: 1 }) }));
    expect(screen.getByRole("heading", { name: "Join on your phone" })).toBeInTheDocument();
    expect(within(screen.getByRole("list", { name: "Players" })).getByText("Ann")).toBeInTheDocument();
    expect(screen.getByText(/Waiting for Ann to start · 5 rounds · 30s each/)).toBeInTheDocument();

    const asked = view({ phase: "question", question: Q, players: [{ ...ANN, answered: true }, BOB], screens: 1 });
    act(() => ws.receive({ type: "state", you: "", room: asked }));
    expect(screen.getByRole("heading", { name: "Most league goals" })).toBeInTheDocument();
    expect(screen.getByText("Max 0 league titles")).toBeInTheDocument();
    expect(screen.getByText("1 of 2 picked")).toBeInTheDocument();

    vi.useFakeTimers({ shouldAdvanceTime: true });
    const revealed = view({ phase: "reveal", question: Q, players: [{ ...ANN, score: 100 }, BOB], answers, best: kane, screens: 1 });
    act(() => ws.receive({ type: "state", you: "", room: revealed }));
    // Lowest first: Bob's Messi, checked, then flagged.
    expect(screen.getByText("Bob picked")).toBeInTheDocument();
    expect(screen.getByText("Checking…")).toBeInTheDocument();
    act(() => vi.advanceTimersByTime(1200));
    expect(screen.getByText(/🚩 Offside/)).toBeInTheDocument();
    act(() => vi.advanceTimersByTime(1300));
    expect(screen.getByText("Ann picked")).toBeInTheDocument();
    act(() => vi.advanceTimersByTime(1200));
    expect(screen.getByText("✓ Onside · +100")).toBeInTheDocument();
    // The best answer, then the scoreboard.
    act(() => vi.advanceTimersByTime(varMs(2) - BEST_MS - 3700 + 200));
    expect(ws.messages).toEqual([]);
    act(() => vi.advanceTimersByTime(BEST_MS));
    // It tells the room the check's over, once.
    expect(ws.messages).toEqual([{ type: "revealDone" }]);
    const rows = screen.getAllByRole("row").slice(1);
    expect(rows.map((r) => r.textContent)).toEqual([
      expect.stringMatching(/^1Ann.*Pierre-Emerick Aubameyang2240\+100100$/),
      expect.stringMatching(/^2Bob.*Lionel Messi🚩3277\+00$/),
    ]);

    act(() => ws.receive({ type: "state", you: "", room: view({ phase: "over", players: [{ ...ANN, score: 100 }, BOB], screens: 1 }) }));
    expect(screen.getByRole("heading", { name: "Ann wins! 🎉" })).toBeInTheDocument();
    // Offside's own sounds: the kick-off whistle, the flag for Messi, a big "yes" for Aubameyang (100 points), the drum roll
    // for the best answer, and the full-time whistle.
    expect(vi.mocked(play).mock.calls.map(([name, o]) => (o?.step ? `${name}:${o.step}` : name))).toEqual([
      "kickOff",
      "flagUp",
      "onside:2",
      "drumRoll",
      "fullTime",
    ]);
  });

  it("leaves the reveal to the TV, with the host's Next round on the phone", async () => {
    localStorage.setItem("ballpark:name", JSON.stringify("Ann"));
    renderApp("/offside?room=KQTR");
    const ws = await inRoom(view({ screens: 1 }));
    expect(screen.getByText("TV connected")).toBeInTheDocument();
    act(() => ws.receive({ type: "state", you: "p1", room: view({ phase: "reveal", question: Q, answers, best: kane, screens: 1 }) }));
    expect(screen.getByText("Watch the TV")).toBeInTheDocument();
    expect(screen.queryByText("Lionel Messi")).toBeNull();
    // Next round waits for the TV's VAR check.
    expect(screen.getByRole("button", { name: "Next round" })).toBeDisabled();
    act(() =>
      ws.receive({
        type: "state",
        you: "p1",
        room: view({ phase: "reveal", question: Q, answers, best: kane, screens: 1, revealDone: true }),
      }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Next round" }));
    expect(ws.messages.at(-1)).toEqual({ type: "next" });
    // Once the TV's gone, the phone shows the reveal itself.
    act(() => ws.receive({ type: "state", you: "p1", room: view({ phase: "reveal", question: Q, answers, best: kane, screens: 0 }) }));
    expect(screen.getByText("Lionel Messi")).toBeInTheDocument();
  });

  it("lets the host go on without the TV's word a while after its check should have ended", async () => {
    localStorage.setItem("ballpark:name", JSON.stringify("Ann"));
    renderApp("/offside?room=KQTR");
    const ws = await inRoom(view({ screens: 1 }));
    vi.useFakeTimers({ shouldAdvanceTime: true });
    act(() => ws.receive({ type: "state", you: "p1", room: view({ phase: "reveal", question: Q, answers, best: kane, screens: 1 }) }));
    act(() => vi.advanceTimersByTime(varMs(2) + 4_000));
    expect(screen.getByRole("button", { name: "Next round" })).toBeDisabled();
    act(() => vi.advanceTimersByTime(1_500));
    expect(screen.getByRole("button", { name: "Next round" })).toBeEnabled();
  });
});
