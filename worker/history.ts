// Finished games: saving them, and reading them back for the history and results pages.
import { getCategory } from "../src/games/slice/categories";
import { getCategory as getHerNameCategory } from "../src/games/her-name/categories";
import { GAME } from "../src/games/her-name/settings";
import type { BallparkGameResult, DibsGameResult, GameResult, HerNameGameResult, MyGame, SliceGameResult } from "../src/lib/apiTypes";
import { bestMissed, gridById, publicGrid, wordPoints } from "./dibs-data";
import { DAILY_SECONDS } from "../src/games/dibs/settings";
import type { Env } from "./env";
import { newId, type User } from "./session";
import { topPercent } from "../src/lib/daily/daily";

// ── Saving ────────────────────────────────────────────────────────────────

export interface FinishedBallparkGame {
  /** The room's settings, plus `mode: "daily"`, `day` and `number` for a Daily. */
  settings: { rounds: number; timer: number; mode?: "daily"; day?: string; number?: number };
  startedAt: number;
  finishedAt: number;
  players: { userId: string; name: string; score: number }[];
  questions: {
    questionId: string;
    prompt: string;
    unit: string;
    answer: number;
    guesses: { userId: string; guess: number | null; pick?: string; points: number }[];
  }[];
  /** Don't remember the names used as the players' display names (a Daily, played under a stand-in name). */
  keepDisplayNames?: boolean;
}

/** Places with ties sharing: scores [90, 90, 70] → [1, 1, 3]. */
function places(scores: number[]): number[] {
  return scores.map((s) => 1 + scores.filter((o) => o > s).length);
}

/** Save a finished Ballpark game in one transaction, with any `extra` statements (a Daily's play). Returns its id. */
export async function saveBallparkGame(
  env: Env,
  game: FinishedBallparkGame,
  extra: (gameId: string) => D1PreparedStatement[] = () => [],
): Promise<string> {
  const db = env.DB;
  const id = newId("g", 9);
  const place = places(game.players.map((p) => p.score));
  const saved = new Set(game.players.map((p) => p.userId));

  const statements: D1PreparedStatement[] = [
    db
      .prepare("INSERT INTO games (id, game_type, settings, started_at, finished_at) VALUES (?, 'ballpark', ?, ?, ?)")
      .bind(id, JSON.stringify(game.settings), game.startedAt, game.finishedAt),
    ...game.players.flatMap((p, i) => [
      db
        .prepare("INSERT INTO game_players (game_id, user_id, display_name, score, place) VALUES (?, ?, ?, ?, ?)")
        .bind(id, p.userId, p.name, p.score, place[i]),
      ...(game.keepDisplayNames ? [] : [db.prepare("UPDATE users SET display_name = ? WHERE id = ?").bind(p.name, p.userId)]),
    ]),
    ...game.questions.flatMap((q, position) => [
      db
        .prepare("INSERT INTO ballpark_questions (game_id, position, question_id, prompt, unit, answer) VALUES (?, ?, ?, ?, ?, ?)")
        .bind(id, position, q.questionId, q.prompt, q.unit, q.answer),
      ...q.guesses
        .filter((g) => saved.has(g.userId))
        .map((g) =>
          db
            .prepare("INSERT INTO ballpark_guesses (game_id, position, user_id, guess, pick, points) VALUES (?, ?, ?, ?, ?, ?)")
            .bind(id, position, g.userId, g.guess, g.pick ?? null, g.points),
        ),
    ]),
  ];
  // batch() is a transaction: if any insert fails, none of them are kept.
  await db.batch([...statements, ...extra(id)]);
  return id;
}

/**
 * Save a finished game of any kind with just its settings and final standings (no per-question details).
 * Used by Slice. Returns the new game's id.
 */
export async function saveGameSummary(
  env: Env,
  game: {
    gameType: string;
    settings: unknown;
    startedAt: number;
    finishedAt: number;
    players: { userId: string; name: string; score: number }[];
    /** Don't remember the names used as the players' display names (a daily pie, played under a stand-in name). */
    keepDisplayNames?: boolean;
  },
  /** More statements to run in the same transaction, given the new game's id. */
  extra: (gameId: string) => D1PreparedStatement[] = () => [],
): Promise<string> {
  const db = env.DB;
  const id = newId("g", 9);
  const place = places(game.players.map((p) => p.score));
  await db.batch([
    db
      .prepare("INSERT INTO games (id, game_type, settings, started_at, finished_at) VALUES (?, ?, ?, ?, ?)")
      .bind(id, game.gameType, JSON.stringify(game.settings), game.startedAt, game.finishedAt),
    ...game.players.flatMap((p, i) => [
      db
        .prepare("INSERT INTO game_players (game_id, user_id, display_name, score, place) VALUES (?, ?, ?, ?, ?)")
        .bind(id, p.userId, p.name, p.score, place[i]),
      ...(game.keepDisplayNames ? [] : [db.prepare("UPDATE users SET display_name = ? WHERE id = ?").bind(p.name, p.userId)]),
    ]),
    ...extra(id),
  ]);
  return id;
}

// ── Reading ───────────────────────────────────────────────────────────────

/** GET /api/me/games: the visitor's most recent finished games of one kind (Ballpark unless `?type=` says). */
export async function myGames(env: Env, user: User, gameType = "ballpark"): Promise<MyGame[]> {
  const { results } = await env.DB.prepare(
    // For daily games, also count how many of the players of the same day's daily scored higher, the same and lower,
    // to work out "Top N%" (topPercent, the same as the results page). Each daily play is its own game, marked in
    // its settings JSON.
    `WITH mine AS (
       SELECT g.id, g.game_type, g.settings, g.finished_at, me.score, me.place,
              json_extract(g.settings, '$.mode') AS mode, json_extract(g.settings, '$.day') AS day
         FROM game_players me
         JOIN games g ON g.id = me.game_id
        WHERE me.user_id = ? AND g.game_type = ?
        ORDER BY g.finished_at DESC
        LIMIT 200
     ),
     daily AS (
       SELECT json_extract(g.settings, '$.day') AS day, p.score
         FROM games g JOIN game_players p ON p.game_id = g.id
        WHERE g.game_type = ? AND json_extract(g.settings, '$.mode') = 'daily'
          AND json_extract(g.settings, '$.day') IN (SELECT day FROM mine WHERE mode = 'daily')
     )
     SELECT m.id, m.game_type, m.settings, m.finished_at, m.score, m.place,
            (SELECT COUNT(*) FROM game_players p WHERE p.game_id = m.id) AS player_count,
            CASE WHEN m.mode = 'daily' THEN (SELECT COUNT(*) FROM daily d WHERE d.day = m.day AND d.score > m.score) END AS daily_higher,
            CASE WHEN m.mode = 'daily' THEN (SELECT COUNT(*) FROM daily d WHERE d.day = m.day AND d.score = m.score) END AS daily_same,
            CASE WHEN m.mode = 'daily' THEN (SELECT COUNT(*) FROM daily d WHERE d.day = m.day AND d.score < m.score) END AS daily_lower
       FROM mine m
      ORDER BY m.finished_at DESC`,
  )
    .bind(user.id, gameType, gameType)
    .all<{
      id: string;
      game_type: string;
      settings: string;
      finished_at: number;
      score: number | null;
      place: number | null;
      player_count: number;
      daily_higher: number | null;
      daily_same: number | null;
      daily_lower: number | null;
    }>();

  return results.map((r) => ({
    id: r.id,
    gameType: r.game_type,
    settings: JSON.parse(r.settings) as unknown,
    finishedAt: r.finished_at,
    score: r.score,
    place: r.place,
    playerCount: r.player_count,
    // Top N% among that day's players (null for other games, or with nobody else yet): the counts above, at, and
    // below your score are all topPercent needs.
    topPercent:
      r.score != null && r.daily_higher != null && r.daily_same != null && r.daily_lower != null
        ? topPercent(
            [
              [r.score + 1, r.daily_higher],
              [r.score, r.daily_same],
              [r.score - 1, r.daily_lower],
            ],
            r.score,
          )
        : null,
  }));
}

/** GET /api/games/:id: one finished game of any kind, or null if there's no such game. */
export async function gameResult(env: Env, id: string, viewer: User | null): Promise<GameResult | null> {
  const type = await env.DB.prepare("SELECT game_type FROM games WHERE id = ?").bind(id).first<string>("game_type");
  if (type === "ballpark") return ballparkGame(env, id, viewer);
  if (type === "slice") return sliceGame(env, id, viewer);
  if (type === GAME) return herNameGame(env, id, viewer);
  if (type === "dibs") return dibsGame(env, id, viewer);
  return null;
}

/**
 * Everything about one finished Ballpark game. Anyone with the link can see it, so it
 * doesn't reveal user ids: players are numbered, and `isYou` marks the visitor.
 */
export async function ballparkGame(env: Env, id: string, viewer: User | null): Promise<BallparkGameResult | null> {
  const game = await env.DB.prepare("SELECT id, game_type, settings, started_at, finished_at FROM games WHERE id = ?")
    .bind(id)
    .first<{ id: string; game_type: string; settings: string; started_at: number; finished_at: number }>();
  if (!game || game.game_type !== "ballpark") return null;

  // These three queries don't depend on each other, so send them together.
  const [players, questions, guesses] = await env.DB.batch([
    env.DB.prepare("SELECT user_id, display_name, score, place FROM game_players WHERE game_id = ? ORDER BY place, display_name").bind(id),
    env.DB.prepare("SELECT position, question_id, prompt, unit, answer FROM ballpark_questions WHERE game_id = ? ORDER BY position").bind(
      id,
    ),
    env.DB.prepare("SELECT position, user_id, guess, pick, points FROM ballpark_guesses WHERE game_id = ?").bind(id),
  ]);

  const playerRows = players.results as { user_id: string; display_name: string; score: number; place: number }[];
  const index = new Map(playerRows.map((p, i) => [p.user_id, i]));
  const guessRows = guesses.results as { position: number; user_id: string; guess: number | null; pick: string | null; points: number }[];

  return {
    id: game.id,
    gameType: "ballpark",
    settings: JSON.parse(game.settings) as { rounds: number; timer: number },
    startedAt: game.started_at,
    finishedAt: game.finished_at,
    players: playerRows.map((p, i) => ({
      player: i,
      name: p.display_name,
      score: p.score,
      place: p.place,
      isYou: p.user_id === viewer?.id,
    })),
    questions: (questions.results as { position: number; question_id: string; prompt: string; unit: string; answer: number }[]).map(
      (q) => ({
        position: q.position,
        questionId: q.question_id,
        prompt: q.prompt,
        unit: q.unit,
        answer: q.answer,
        guesses: guessRows
          .filter((g) => g.position === q.position)
          .map((g) => ({ player: index.get(g.user_id) ?? -1, guess: g.guess, pick: g.pick ?? undefined, points: g.points })),
      }),
    ),
  };
}

/** What a Slice game saves in its settings JSON (see saveGame in slice-room.ts). */
interface SavedSliceSettings {
  rounds: number;
  timer: number;
  /** Lives per category. Games saved before lives existed don't have it. */
  lives?: number;
  /** Each category played, with who found each answer (by name), in the same order as the category's answers. */
  categories: { id: string; foundBy: (string | null)[] }[];
  /** Each player's slice color by name. Games saved before colors were added don't have it. */
  colors?: Record<string, number>;
}

/**
 * One finished Slice game. The answers come from categories.ts rather than the database, so a category that's
 * since been removed is left out.
 */
export async function sliceGame(env: Env, id: string, viewer: User | null): Promise<SliceGameResult | null> {
  const game = await env.DB.prepare("SELECT id, game_type, settings, started_at, finished_at FROM games WHERE id = ?")
    .bind(id)
    .first<{ id: string; game_type: string; settings: string; started_at: number; finished_at: number }>();
  if (!game || game.game_type !== "slice") return null;
  const { results: playerRows } = await env.DB.prepare(
    "SELECT user_id, display_name, score, place FROM game_players WHERE game_id = ? ORDER BY place, display_name",
  )
    .bind(id)
    .all<{ user_id: string; display_name: string; score: number; place: number }>();

  const settings = JSON.parse(game.settings) as SavedSliceSettings;
  const categories = settings.categories.flatMap((played) => {
    const c = getCategory(played.id);
    if (!c) return [];
    return [
      {
        id: c.id,
        title: c.title,
        measure: c.measure,
        people: !!c.people,
        source: c.source,
        answers: c.answers.map((a, i) => ({
          id: a.id,
          label: a.label,
          valueText: a.valueText,
          points: a.points,
          foundBy: played.foundBy[i] ?? null,
        })),
      },
    ];
  });

  // Older games didn't save colors: hand them out in standings order, then to anyone else who found something.
  const colors: Record<string, number> = { ...settings.colors };
  const names = [...playerRows.map((p) => p.display_name), ...categories.flatMap((c) => c.answers.map((a) => a.foundBy))];
  let next = 0;
  for (const name of names) {
    if (name == null || colors[name] != null) continue;
    while (Object.values(colors).includes(next)) next++;
    colors[name] = next;
  }

  return {
    id: game.id,
    gameType: "slice",
    settings: { rounds: settings.rounds, timer: settings.timer, lives: settings.lives },
    startedAt: game.started_at,
    finishedAt: game.finished_at,
    players: playerRows.map((p, i) => ({
      player: i,
      name: p.display_name,
      score: p.score,
      place: p.place,
      isYou: p.user_id === viewer?.id,
    })),
    colors,
    categories,
  };
}

/** One Her name roll call (anyone with the link can see it). */
export async function herNameGame(env: Env, id: string, viewer: User | null): Promise<HerNameGameResult | null> {
  const game = await env.DB.prepare(
    "SELECT g.settings, g.finished_at, p.user_id, p.score FROM games g JOIN game_players p ON p.game_id = g.id WHERE g.id = ? AND g.game_type = ?",
  )
    .bind(id, GAME)
    .first<{ settings: string; finished_at: number; user_id: string; score: number }>();
  if (!game) return null;
  const settings = JSON.parse(game.settings) as {
    day: string;
    number: number;
    rounds: { category: string; points: number; named: number[] }[];
  };
  return {
    id,
    gameType: GAME,
    day: settings.day,
    number: settings.number,
    total: game.score,
    finishedAt: game.finished_at,
    isYou: viewer?.id === game.user_id,
    rounds: settings.rounds.map((r) => ({ ...r, title: getHerNameCategory(r.category)?.title ?? "A retired category" })),
  };
}

/** What a Dibs game saves in its settings JSON (see dibs.ts and dibs-room.ts). */
type SavedDibsSettings =
  | { mode: "daily"; day: string; number: number; grid: string; found: string[] }
  | {
      mode: "friends";
      size: number;
      seconds: number;
      grid: string;
      claims: { word: string; by: string }[];
      colors: Record<string, number>;
    };

/** One Dibs game (anyone with the link can see it). Points are worked out again from the grid. */
export async function dibsGame(env: Env, id: string, viewer: User | null): Promise<DibsGameResult | null> {
  const game = await env.DB.prepare("SELECT settings, finished_at FROM games WHERE id = ? AND game_type = 'dibs'")
    .bind(id)
    .first<{ settings: string; finished_at: number }>();
  if (!game) return null;
  const settings = JSON.parse(game.settings) as SavedDibsSettings;
  const record = gridById(settings.grid);
  if (!record) return null;
  const grid = publicGrid(record);
  const { results: playerRows } = await env.DB.prepare(
    "SELECT user_id, display_name, score, place FROM game_players WHERE game_id = ? ORDER BY place, display_name",
  )
    .bind(id)
    .all<{ user_id: string; display_name: string; score: number; place: number }>();
  const daily = settings.mode === "daily";
  const found = daily ? settings.found.map((word) => ({ word, by: playerRows[0]?.display_name ?? "" })) : settings.claims;
  const colors: Record<string, number> = daily ? {} : settings.colors;
  const words = found.map(({ word, by }) => ({
    word,
    by,
    points: wordPoints(grid, word),
    theme: grid.themeWords.includes(word),
    hidden: word === grid.hidden,
    color: colors[by],
  }));
  return {
    id,
    gameType: "dibs",
    mode: settings.mode,
    day: daily ? settings.day : undefined,
    number: daily ? settings.number : undefined,
    size: record.size,
    seconds: daily ? DAILY_SECONDS : settings.seconds,
    finishedAt: game.finished_at,
    letters: grid.letters,
    theme: grid.theme,
    hidden: grid.hidden,
    players: playerRows.map((p, i) => ({
      player: i,
      name: p.display_name,
      score: p.score,
      place: p.place,
      isYou: p.user_id === viewer?.id,
      color: colors[p.display_name] ?? i,
    })),
    words,
    hiddenBy: words.find((w) => w.hidden)?.by ?? null,
    missed: bestMissed(grid, new Set(words.map((w) => w.word))),
  };
}
