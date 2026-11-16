// Ballpark's other pages: your games (history) and one game's summary (results).
import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderApp } from "../../../test/render";
import { api } from "../../../test/api";
import type { BallparkGameResult, MyGame } from "../../../lib/apiTypes";
import { resolveQuestion } from "../generated";

const alaska = resolveQuestion("alaska-population")!;

const game = (n: number, over: Partial<MyGame> = {}): MyGame => ({
  id: `g${n}`,
  gameType: "ballpark",
  settings: { rounds: 10, timer: 30 },
  finishedAt: Date.now() - n * 60_000,
  score: n,
  place: 1,
  playerCount: 1,
  topPercent: null,
  ...over,
});
const daily = (n: number) => game(n, { settings: { rounds: 10, timer: 30, mode: "daily", day: "2026-11-01", number: n } });

describe("your games", () => {
  it("lists them, with filters once there are dailies and games with friends", async () => {
    api({ "GET /api/me/games": [game(1, { playerCount: 3, place: 2 }), daily(2), game(3, { gameType: "slice" })] });
    const { user } = renderApp("/games/ballpark/history");
    const list = await screen.findByRole("list");
    expect(within(list).getAllByRole("link")).toHaveLength(2);
    expect(within(list).getAllByRole("link")[0]).toHaveTextContent(/2nd of 3 · 10 questions/);
    await user.click(screen.getByRole("button", { name: "Daily" }));
    expect(within(screen.getByRole("list")).getAllByRole("link")).toHaveLength(1);
    await user.click(screen.getByRole("button", { name: "Friends" }));
    expect(within(screen.getByRole("list")).getByRole("link")).toHaveTextContent("Friends");
  });

  it("says when a filter has nothing", async () => {
    api({ "GET /api/me/games": [game(1), daily(2)] });
    const { user } = renderApp("/games/ballpark/history");
    await screen.findByRole("list");
    await user.click(screen.getByRole("button", { name: "Friends" }));
    expect(screen.getByRole("link", { name: /Solo game/ })).toBeInTheDocument();
  });

  it("pages through many games", async () => {
    api({ "GET /api/me/games": Array.from({ length: 25 }, (_, i) => game(i + 1)) });
    const { user } = renderApp("/games/ballpark/history");
    await screen.findByRole("list");
    expect(screen.getAllByRole("link", { name: /Solo game/ })).toHaveLength(10);
    const [, next] = within(screen.getByRole("navigation", { name: "Pages" })).getAllByRole("button");
    await user.click(next);
    await user.click(next);
    expect(screen.getAllByRole("link", { name: /Solo game/ })).toHaveLength(5);
    expect(next).toBeDisabled();
  });

  it("says when there are none yet, or they can't be loaded", async () => {
    api({ "GET /api/me/games": [] });
    const first = renderApp("/games/ballpark/history");
    expect(await screen.findByText("No finished games yet.")).toBeInTheDocument();
    first.unmount();
    api({ "GET /api/me/games": new Response("", { status: 500 }) });
    renderApp("/games/ballpark/history");
    expect(await screen.findByText("Couldn't load your games. Try again in a moment.")).toBeInTheDocument();
  });
});

describe("a game's summary", () => {
  const result: BallparkGameResult = {
    id: "g_1",
    gameType: "ballpark",
    settings: { rounds: 5, timer: 0 },
    startedAt: 1,
    finishedAt: Date.now(),
    players: [
      { player: 0, name: "Ann", score: 180, place: 1, isYou: false },
      { player: 1, name: "Bob", score: 120, place: 2, isYou: true },
    ],
    questions: [
      {
        position: 0,
        questionId: alaska.id,
        prompt: alaska.prompt,
        unit: alaska.unit,
        answer: alaska.answer,
        guesses: [
          { player: 1, guess: null, points: 0 },
          { player: 0, guess: 700_000, points: 90 },
        ],
      },
      { position: 1, questionId: "retired-question", prompt: "An old question?", unit: "dollars", answer: 1500, guesses: [] },
    ],
  };

  it("shows the standings and every question, with who guessed what", async () => {
    api({ "GET /api/games/g_1": result });
    const { user } = renderApp("/games/ballpark/results/g_1");
    expect(await screen.findByText("Ann won!")).toBeInTheDocument();
    expect(screen.getByText(/2 questions · Unlimited time/)).toBeInTheDocument();
    expect(screen.getByText(alaska.prompt)).toBeInTheDocument();
    expect(screen.getByText(alaska.answerText)).toBeInTheDocument();
    expect(screen.getByText("$1,500")).toBeInTheDocument();
    const rows = within(screen.getAllByRole("table")[0]).getAllByRole("row").slice(1);
    expect(rows.map((r) => r.textContent)).toEqual(["Ann700,000 people90", "BobNo answer0"]);
    await user.click(screen.getByRole("button", { name: "Copy link to these results" }));
    expect(await screen.findByText("Copied")).toBeInTheDocument();
  });

  it("calls a tie, and names no winner for a solo game", async () => {
    api({ "GET /api/games/g_1": { ...result, players: result.players.map((p) => ({ ...p, place: 1 })) } });
    const first = renderApp("/games/ballpark/results/g_1");
    expect(await screen.findByText("It's a tie!")).toBeInTheDocument();
    first.unmount();
    api({ "GET /api/games/g_1": { ...result, players: [{ ...result.players[1], place: 1 }] } });
    renderApp("/games/ballpark/results/g_1");
    expect((await screen.findAllByText("Bob")).length).toBeGreaterThan(0);
    expect(screen.queryByText(/won!/)).toBeNull();
  });

  it("has nothing for a missing game, or a Slice game", async () => {
    const first = renderApp("/games/ballpark/results/nope");
    expect(await screen.findByText("There's no game at this link.")).toBeInTheDocument();
    first.unmount();
    api({ "GET /api/games/g_s": { id: "g_s", gameType: "slice" } });
    const second = renderApp("/games/ballpark/results/g_s");
    expect(await screen.findByText("There's no game at this link.")).toBeInTheDocument();
    second.unmount();
    api({ "GET /api/games/g_x": new Response("", { status: 500 }) });
    renderApp("/games/ballpark/results/g_x");
    expect(await screen.findByText("Couldn't load this game. Try again in a moment.")).toBeInTheDocument();
  });
});
