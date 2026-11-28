// Slice's other pages: your games (history) and one game's summary (results).
import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderApp } from "../../../test/render";
import { api } from "../../../test/api";
import type { MyGame, SliceGameResult } from "../../../lib/apiTypes";
import { getCategory } from "../categories";

const countries = getCategory("populous-countries")!;

describe("your games", () => {
  const game = (n: number, over: Partial<MyGame> = {}): MyGame => ({
    id: `s${n}`,
    gameType: "slice",
    settings: { rounds: 5, timer: 30, categories: [{}, {}, {}] },
    finishedAt: Date.now() - n * 3600_000,
    score: 100 + n,
    place: 1,
    playerCount: 3,
    topPercent: null,
    ...over,
  });

  it("lists them, linking to each game or daily pie", async () => {
    api({
      "GET /api/me/games": [
        game(1),
        game(2, { settings: { rounds: 5, timer: 30, mode: "daily", day: "2026-11-10", number: 25 }, topPercent: 4 }),
        game(3, { gameType: "ballpark" }),
      ],
    });
    renderApp("/slice/history");
    const rows = within(await screen.findByRole("list")).getAllByRole("link");
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveTextContent(/1st of 3 · 3 categories/);
    expect(rows[0]).toHaveAttribute("href", "/slice/results/s1");
    expect(rows[1]).toHaveTextContent(/Daily pie #25 · Top 4%/);
    expect(rows[1]).toHaveAttribute("href", "/slice/daily/2026-11-10");
  });

  it("says when there are none, or they can't be loaded", async () => {
    api({ "GET /api/me/games": [] });
    const first = renderApp("/slice/history");
    expect(await screen.findByText("No finished games yet.")).toBeInTheDocument();
    first.unmount();
    api({ "GET /api/me/games": new Response("", { status: 503 }) });
    renderApp("/slice/history");
    expect(await screen.findByText("Couldn't load your games. Try again in a moment.")).toBeInTheDocument();
  });
});

describe("a game's summary", () => {
  const result: SliceGameResult = {
    id: "g_s",
    gameType: "slice",
    settings: { rounds: 5, timer: 0, lives: 1, mode: "turns" },
    startedAt: 1,
    finishedAt: Date.now(),
    players: [
      { player: 0, name: "Ann", score: 65, place: 1, isYou: true },
      { player: 1, name: "Bob", score: 8, place: 2, isYou: false },
    ],
    colors: { Ann: 0, Bob: 1 },
    categories: [
      {
        id: countries.id,
        title: countries.title,
        measure: countries.measure,
        people: false,
        source: countries.source,
        answers: countries.answers.map((a, i) => ({
          id: a.id,
          label: a.label,
          valueText: a.valueText,
          points: a.points,
          foundBy: i < 2 ? "Ann" : i === 2 ? "Bob" : null,
        })),
      },
    ],
  };

  it("shows the standings, then each category's pie and who found what", async () => {
    api({ "GET /api/games/g_s": result, "GET /api/me/votes": {} });
    const { user } = renderApp("/slice/results/g_s");
    expect(await screen.findByText("You won!")).toBeInTheDocument();
    expect(screen.getByText(/Take turns · 1 category · Unlimited time · 1 life/)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: countries.title })).toBeInTheDocument();
    for (const a of countries.answers) expect(screen.getAllByText(a.label).length).toBeGreaterThan(0);
    await user.click(screen.getByRole("button", { name: "Copy link to these results" }));
    expect(await screen.findByText("Copied")).toBeInTheDocument();
  });

  it("says a race and its time per category", async () => {
    api({ "GET /api/games/g_s": { ...result, settings: { ...result.settings, mode: "race", raceTimer: 120 } } });
    renderApp("/slice/results/g_s");
    expect(await screen.findByText(/Race · 1 category · 2m per category · 1 life/)).toBeInTheDocument();
  });

  it("calls a tie, or someone else's win", async () => {
    api({ "GET /api/games/g_s": { ...result, players: result.players.map((p) => ({ ...p, place: 1 })) } });
    const first = renderApp("/slice/results/g_s");
    expect(await screen.findByText("It's a tie!")).toBeInTheDocument();
    first.unmount();
    api({ "GET /api/games/g_s": { ...result, players: result.players.map((p) => ({ ...p, isYou: false })) } });
    renderApp("/slice/results/g_s");
    expect(await screen.findByText("Ann won!")).toBeInTheDocument();
  });

  it("has nothing for a missing game, or a Ballpark game", async () => {
    const first = renderApp("/slice/results/nope");
    expect(await screen.findByText("There's no game at this link.")).toBeInTheDocument();
    first.unmount();
    api({ "GET /api/games/g_b": { id: "g_b", gameType: "ballpark" } });
    const second = renderApp("/slice/results/g_b");
    expect(await screen.findByText("There's no game at this link.")).toBeInTheDocument();
    second.unmount();
    api({ "GET /api/games/g_x": new Response("", { status: 500 }) });
    renderApp("/slice/results/g_x");
    expect(await screen.findByText("Couldn't load this game. Try again in a moment.")).toBeInTheDocument();
  });
});
