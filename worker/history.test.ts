// Saving finished games and reading them back (history.ts), through GET /api/me/games and GET /api/games/:id.
import { env } from "cloudflare:test";
import { describe, expect, it } from "vitest";
import { saveBallparkGame, saveGameSummary } from "./history";
import { getCategory } from "../src/games/slice/categories";
import type { BallparkGameResult, MyGame, SliceGameResult } from "../src/lib/apiTypes";
import { getJson, newGuest } from "./test/helpers";

const displayName = (id: string) => env.DB.prepare("SELECT display_name FROM users WHERE id = ?").bind(id).first<string>("display_name");

describe("Ballpark games", () => {
  async function playedGame() {
    const [ann, bob, cat] = [await newGuest(), await newGuest(), await newGuest()];
    const id = await saveBallparkGame(env, {
      settings: { rounds: 5, timer: 30 },
      startedAt: 1000,
      finishedAt: 2000,
      players: [
        { userId: ann.id, name: "Ann", score: 150 },
        { userId: bob.id, name: "Bob", score: 150 },
        { userId: cat.id, name: "Cat", score: 90 },
      ],
      questions: [
        {
          questionId: "q1",
          prompt: "How tall?",
          unit: "meters",
          answer: 10,
          guesses: [
            { userId: ann.id, guess: 10, points: 100 },
            { userId: bob.id, guess: null, points: 0 },
            { userId: cat.id, guess: 5, pick: "x", points: 50 },
            { userId: "u_someone_else", guess: 1, points: 1 },
          ],
        },
      ],
    });
    return { id, ann, bob, cat };
  }

  it("saves the game with shared places for ties, and remembers each player's name", async () => {
    const { id, ann, cat } = await playedGame();
    const game = await getJson<BallparkGameResult>(`/api/games/${id}`, ann.cookie);
    expect(game).toMatchObject({ id, gameType: "ballpark", settings: { rounds: 5, timer: 30 }, startedAt: 1000, finishedAt: 2000 });
    expect(game.players).toEqual([
      { player: 0, name: "Ann", score: 150, place: 1, isYou: true },
      { player: 1, name: "Bob", score: 150, place: 1, isYou: false },
      { player: 2, name: "Cat", score: 90, place: 3, isYou: false },
    ]);
    expect(await displayName(cat.id)).toBe("Cat");
  });

  it("keeps the questions and guesses, without user ids, and only the players' own guesses", async () => {
    const { id } = await playedGame();
    const game = await getJson<BallparkGameResult>(`/api/games/${id}`);
    expect(game.players.every((p) => !p.isYou)).toBe(true);
    expect(JSON.stringify(game)).not.toMatch(/u_/);
    expect(game.questions).toHaveLength(1);
    expect(game.questions[0]).toMatchObject({ position: 0, questionId: "q1", prompt: "How tall?", unit: "meters", answer: 10 });
    expect(game.questions[0].guesses.sort((a, b) => a.player - b.player)).toEqual([
      { player: 0, guess: 10, pick: undefined, points: 100 },
      { player: 1, guess: null, pick: undefined, points: 0 },
      { player: 2, guess: 5, pick: "x", points: 50 },
    ]);
  });

  it("lists each player's games, newest first", async () => {
    const { id, ann } = await playedGame();
    const later = await saveBallparkGame(env, {
      settings: { rounds: 10, timer: 0 },
      startedAt: 3000,
      finishedAt: 4000,
      players: [{ userId: ann.id, name: "Annie", score: 300 }],
      questions: [],
    });
    const games = await getJson<MyGame[]>("/api/me/games?type=ballpark", ann.cookie);
    expect(games.map((g) => [g.id, g.score, g.place, g.playerCount, g.topPercent])).toEqual([
      [later, 300, 1, 1, null],
      [id, 150, 1, 3, null],
    ]);
    expect(await getJson("/api/me/games?type=slice", ann.cookie)).toEqual([]);
  });

  it("gives each Daily its Top % among that day's players, without changing anyone's name", async () => {
    const [me, a, b] = [await newGuest(), await newGuest(), await newGuest()];
    const daily = (userId: string, score: number, day = "2026-01-01") =>
      saveBallparkGame(env, {
        settings: { rounds: 10, timer: 30, mode: "daily", day, number: 1 },
        startedAt: 1,
        finishedAt: 2,
        players: [{ userId, name: "You", score }],
        questions: [],
        keepDisplayNames: true,
      });
    await daily(a.id, 900);
    await daily(b.id, 100);
    await daily(b.id, 999, "2026-01-02");
    await daily(me.id, 500);
    // The day's score counts, as saving a real Daily records them (finishPlayStatements).
    for (const [day, score] of [
      ["2026-01-01", 900],
      ["2026-01-01", 100],
      ["2026-01-02", 999],
      ["2026-01-01", 500],
    ] as const)
      await env.DB.prepare("INSERT INTO daily_counts (game, day, slot, score, n) VALUES ('ballpark', ?, -1, ?, 1)").bind(day, score).run();
    const [mine] = await getJson<MyGame[]>("/api/me/games?type=ballpark", me.cookie);
    expect(mine.topPercent).toBe(50);
    expect(await displayName(me.id)).toBeNull();
  });

  it("saves nothing if any part fails", async () => {
    const ann = await newGuest();
    await expect(
      saveBallparkGame(env, {
        settings: { rounds: 5, timer: 30 },
        startedAt: 1,
        finishedAt: 2,
        players: [
          { userId: ann.id, name: "Ann", score: 1 },
          { userId: ann.id, name: "Ann again", score: 2 },
        ],
        questions: [],
      }),
    ).rejects.toThrow(/UNIQUE/);
    expect(await getJson("/api/me/games", ann.cookie)).toEqual([]);
  });
});

describe("Slice games", () => {
  const category = getCategory("populous-countries")!;

  it("rebuilds the game from its categories, with who found each answer", async () => {
    const [ann, bob] = [await newGuest(), await newGuest()];
    const foundBy = category.answers.map((_, i) => (i === 0 ? "Ann" : i === 1 ? "Bob" : null));
    const id = await saveGameSummary(env, {
      gameType: "slice",
      settings: {
        rounds: 5,
        timer: 30,
        lives: 3,
        categories: [
          { id: category.id, foundBy },
          { id: "a-category-since-removed", foundBy: [] },
        ],
        colors: { Ann: 4, Bob: 1 },
      },
      startedAt: 1,
      finishedAt: 2,
      players: [
        { userId: ann.id, name: "Ann", score: category.answers[0].points },
        { userId: bob.id, name: "Bob", score: category.answers[1].points },
      ],
    });
    const game = await getJson<SliceGameResult>(`/api/games/${id}`, bob.cookie);
    expect(game.settings).toEqual({ rounds: 5, timer: 30, lives: 3, mode: "turns" });
    expect(game.colors).toEqual({ Ann: 4, Bob: 1 });
    expect(game.players.map((p) => [p.name, p.place, p.isYou])).toEqual([
      ["Ann", 1, false],
      ["Bob", 2, true],
    ]);
    expect(game.categories).toHaveLength(1);
    expect(game.categories[0]).toMatchObject({ id: category.id, title: category.title });
    expect(game.categories[0].answers.map((a) => a.foundBy)).toEqual(foundBy);
    expect(await getJson("/api/me/games?type=slice", ann.cookie)).toHaveLength(1);
  });

  it("shows an older game with its categories as they were, retired ones too", async () => {
    const ann = await newGuest();
    const finishedAt = Date.parse("2026-11-20T12:00:00Z");
    const id = await saveGameSummary(env, {
      gameType: "slice",
      settings: {
        rounds: 5,
        timer: 30,
        mode: "daily",
        categories: [
          { id: "planets", foundBy: [null, null, null, null, null, "Ann", "Ann", null] },
          { id: "mexico-cities", foundBy: ["Ann"] },
        ],
      },
      startedAt: finishedAt - 60_000,
      finishedAt,
      players: [{ userId: ann.id, name: "Ann", score: 1 }],
    });
    const game = await getJson<SliceGameResult>(`/api/games/${id}`);
    const [planets, mexico] = game.categories;
    expect(planets.answers.map((a) => a.label)).toHaveLength(8);
    expect(planets.answers.filter((a) => a.foundBy).map((a) => a.label)).toEqual(["Venus", "Mars"]);
    expect(planets.answers.reduce((sum, a) => sum + a.points, 0)).toBe(100);
    expect(mexico).toMatchObject({ title: "Most populous cities in Mexico after Mexico City" });
    expect(mexico.answers[0]).toMatchObject({ label: "Tijuana", foundBy: "Ann" });
  });

  it("shows the answers a game saved, whatever the category has now", async () => {
    const ann = await newGuest();
    const answers = [
      { id: "jupiter", label: "Jupiter", valueText: "big", points: 60 },
      { id: "pluto", label: "Pluto", valueText: "small", points: 40 },
    ];
    const id = await saveGameSummary(env, {
      gameType: "slice",
      settings: { rounds: 5, timer: 30, categories: [{ id: "planets", foundBy: [null, "Ann"], answers }] },
      startedAt: 1,
      finishedAt: Date.now(),
      players: [{ userId: ann.id, name: "Ann", score: 40 }],
    });
    const game = await getJson<SliceGameResult>(`/api/games/${id}`);
    expect(game.categories[0].answers).toEqual([
      { ...answers[0], foundBy: null },
      { ...answers[1], foundBy: "Ann" },
    ]);
  });

  it("hands out colors for games saved before colors were", async () => {
    const ann = await newGuest();
    const id = await saveGameSummary(env, {
      gameType: "slice",
      settings: { rounds: 5, timer: 30, categories: [{ id: category.id, foundBy: ["Ann", "Gone"] }] },
      startedAt: 1,
      finishedAt: 2,
      players: [{ userId: ann.id, name: "Ann", score: 1 }],
    });
    const game = await getJson<SliceGameResult>(`/api/games/${id}`);
    expect(game.colors).toEqual({ Ann: 0, Gone: 1 });
    expect(game.settings.lives).toBeUndefined();
  });

  it("says a game was a race, with its time per category", async () => {
    const ann = await newGuest();
    const id = await saveGameSummary(env, {
      gameType: "slice",
      settings: { rounds: 5, timer: 30, lives: 3, mode: "race", raceTimer: 45, categories: [] },
      startedAt: 1,
      finishedAt: 2,
      players: [{ userId: ann.id, name: "Ann", score: 0 }],
    });
    const game = await getJson<SliceGameResult>(`/api/games/${id}`);
    expect(game.settings).toEqual({ rounds: 5, timer: 30, lives: 3, mode: "race", raceTimer: 45 });
  });
});
