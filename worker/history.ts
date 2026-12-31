// Finished games: saving them, and reading them back for the history and results pages.
import { categoryAsPlayed } from "../src/games/slice/categories";
import { getCategory as getHerNameCategory } from "../src/games/her-name/categories";
import { GAME } from "../src/games/her-name/settings";
import { GAME as WILDCARD } from "../src/games/wildcard/settings";
import { getCategory as getWildcardCategory } from "../src/games/wildcard/categories";
import type {
  BallparkGameResult,
  DibsGameResult,
  GameResult,
  HerNameFriendsResult,
  HerNameGameResult,
  WildcardGameResult,
  MyGame,
  OffsideFriendsResult,
  OffsideGameResult,
  OffsidePlayer,
  SliceGameResult,
  WildcardFriendsResult,
} from "../src/lib/apiTypes";
import { FRIENDS_QUESTIONS, getDailyQuestion, getPlayer, pickPoints, roundOf, statOf, teamResult } from "../src/games/offside/data";
import { GAME as OFFSIDE, STAT_KEYS } from "../src/games/offside/settings";
import { bestMissed, gridById, scoringGrid, wordPoints } from "./dibs-data";
import { DAILY_SECONDS } from "../src/games/dibs/settings";
import { isDefaultName } from "../src/lib/rooms/names";
import type { Env } from "./env";
import { newId, type User } from "./session";
import { topPercent } from "../src/lib/daily/daily";
import { DEFAULT_RACE_TIMER } from "../src/games/slice/protocol";
import { memo } from "./memo";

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
      ...(game.keepDisplayNames || isDefaultName(p.name)
        ? []
        : [db.prepare("UPDATE users SET display_name = ? WHERE id = ?").bind(p.name, p.userId)]),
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
      ...(game.keepDisplayNames || isDefaultName(p.name)
        ? []
        : [db.prepare("UPDATE users SET display_name = ? WHERE id = ?").bind(p.name, p.userId)]),
    ]),
    ...extra(id),
  ]);
  return id;
}

// ── Reading ───────────────────────────────────────────────────────────────

/** For myGames: how many of a daily's players, bots too, have a total higher than, the same as or lower than yours. */
const dailyPlayers = (compare: ">" | "=" | "<") =>
  `CASE WHEN m.mode = 'daily' THEN ${["daily_counts", "daily_bot_counts"]
    .map(
      (table) =>
        `(SELECT COALESCE(SUM(c.n), 0) FROM ${table} c WHERE c.game = m.game_type AND c.day = m.day AND c.slot = -1 AND c.score ${compare} m.score)`,
    )
    .join(" + ")} END`;

/** GET /api/me/games: the visitor's most recent finished games of one kind (Ballpark unless `?type=` says). */
export async function myGames(env: Env, user: User, gameType = "ballpark"): Promise<MyGame[]> {
  const { results } = await env.DB.prepare(
    // For daily games, also how many of that day's players scored higher, the same and lower, to work out "Top N%"
    // (topPercent, the same as the results page), from the day's score counts (slot -1: totals), the bots' too. Each
    // daily play is its own game, marked in its settings JSON. CROSS JOIN starts from your own games (by the
    // game_players_by_user index), not every game of the kind.
    `WITH mine AS (
       SELECT g.id, g.game_type, g.settings, g.finished_at, me.score, me.place,
              json_extract(g.settings, '$.mode') AS mode, json_extract(g.settings, '$.day') AS day
         FROM game_players me
        CROSS JOIN games g ON g.id = me.game_id
        WHERE me.user_id = ? AND g.game_type = ?
        ORDER BY g.finished_at DESC
        LIMIT 200
     )
     SELECT m.id, m.game_type, m.settings, m.finished_at, m.score, m.place,
            (SELECT COUNT(*) FROM game_players p WHERE p.game_id = m.id) AS player_count,
            ${dailyPlayers(">")} AS daily_higher,
            ${dailyPlayers("=")} AS daily_same,
            ${dailyPlayers("<")} AS daily_lower
       FROM mine m
      ORDER BY m.finished_at DESC`,
  )
    .bind(user.id, gameType)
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

/** A saved game's row, and its players' (best first). */
interface GameRow {
  id: string;
  game_type: string;
  settings: string;
  started_at: number;
  finished_at: number;
}
interface PlayerRow {
  user_id: string;
  display_name: string;
  score: number;
  place: number;
}
export interface Loaded {
  game: GameRow;
  players: PlayerRow[];
}

/**
 * Saved games, kept a minute per Worker instance: a finished game's results page is often opened by everyone who played
 * it at once, and a link preview reads it too. A minute, not longer, since signing in moves a guest's games to their
 * account (and a game's players are how its page knows which one is you).
 */
const loadedGames = memo<Loaded | null>(60_000, 500);
const ballparkDetails = memo<[D1Result, D1Result]>(60_000, 500);

/** A saved game and its players (best first), or null if there's no such game. One trip to the database. */
export async function loadGame(env: Env, id: string): Promise<Loaded | null> {
  const hit = loadedGames.get(id);
  if (hit !== undefined) return hit;
  const [games, players] = await env.DB.batch([
    env.DB.prepare("SELECT id, game_type, settings, started_at, finished_at FROM games WHERE id = ?").bind(id),
    env.DB.prepare("SELECT user_id, display_name, score, place FROM game_players WHERE game_id = ? ORDER BY place, display_name").bind(id),
  ]);
  const game = (games.results as GameRow[])[0];
  const loaded = game ? { game, players: players.results as PlayerRow[] } : null;
  // A game that isn't there yet may be about to be (its room is saving it): only found games are kept.
  if (loaded) loadedGames.set(id, loaded);
  return loaded;
}

/**
 * GET /api/games/:id: one finished game of any kind, or null if there's no such game. The game and its players are
 * read in one trip to the database (each trip is a wait); only Ballpark needs a second, for its questions.
 */
export async function gameResult(env: Env, id: string, viewer: User | null): Promise<GameResult | null> {
  const loaded = await loadGame(env, id);
  if (!loaded) return null;
  const { game } = loaded;
  if (game.game_type === "ballpark") return ballparkGame(env, loaded, viewer);
  if (game.game_type === "slice") return sliceGame(loaded, viewer);
  if (game.game_type === GAME) return herNameGame(loaded, viewer);
  if (game.game_type === "dibs") return dibsGame(loaded, viewer);
  if (game.game_type === OFFSIDE) return offsideGame(loaded, viewer);
  if (game.game_type === WILDCARD) return wildcardGame(loaded, viewer);
  return null;
}

/**
 * Everything about one finished Ballpark game. Anyone with the link can see it, so it
 * doesn't reveal user ids: players are numbered, and `isYou` marks the visitor.
 */
async function ballparkGame(env: Env, { game, players: playerRows }: Loaded, viewer: User | null): Promise<BallparkGameResult> {
  const id = game.id;
  // These two queries don't depend on each other, so send them together.
  let details = ballparkDetails.get(id);
  if (!details) {
    const [questions, guesses] = await env.DB.batch([
      env.DB.prepare("SELECT position, question_id, prompt, unit, answer FROM ballpark_questions WHERE game_id = ? ORDER BY position").bind(
        id,
      ),
      env.DB.prepare("SELECT position, user_id, guess, pick, points FROM ballpark_guesses WHERE game_id = ?").bind(id),
    ]);
    details = [questions, guesses];
    ballparkDetails.set(id, details);
  }
  const [questions, guesses] = details;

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
  /** "turns" or "race" for games with friends ("daily" for a Daily pie). Games saved before race mode don't have it. */
  mode?: "turns" | "race" | "daily";
  /** Seconds per category in a race. */
  raceTimer?: number;
  /**
   * Each category played, with who found each answer (by name), in the same order as its answers. `answers` is the
   * category's answers as played; games saved before December 2026 don't have it, and use categories.ts (as it was).
   */
  categories: { id: string; foundBy: (string | null)[]; answers?: { id: string; label: string; valueText: string; points: number }[] }[];
  /** Each player's slice color by name. Games saved before colors were added don't have it. */
  colors?: Record<string, number>;
}

/**
 * One finished Slice game: its saved answers, or for older games, categories.ts as it was when the game finished
 * (retired.ts). A category missing from both is left out.
 */
function sliceGame({ game, players: playerRows }: Loaded, viewer: User | null): SliceGameResult {
  const settings = JSON.parse(game.settings) as SavedSliceSettings;
  const categories = settings.categories.flatMap((played) => {
    const c = categoryAsPlayed(played.id, game.finished_at);
    if (!c) return [];
    return [
      {
        id: c.id,
        title: c.title,
        measure: c.measure,
        people: !!c.people,
        source: c.source,
        answers: (played.answers ?? c.answers).map((a, i) => ({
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
    settings: {
      rounds: settings.rounds,
      timer: settings.timer,
      lives: settings.lives,
      mode: settings.mode ?? "turns",
      raceTimer: settings.mode === "race" ? (settings.raceTimer ?? DEFAULT_RACE_TIMER) : undefined,
    },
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

/** One Her name roll call, or game with friends (anyone with the link can see it). */
function herNameGame(loaded: Loaded, viewer: User | null): HerNameGameResult | HerNameFriendsResult | null {
  const { game, players } = loaded;
  if ((JSON.parse(game.settings) as { mode?: string }).mode === "friends") return herNameFriendsGame(loaded, viewer);
  const player = players[0];
  if (!player) return null;
  const id = game.id;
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
    total: player.score,
    finishedAt: game.finished_at,
    isYou: viewer?.id === player.user_id,
    rounds: settings.rounds.map((r) => ({ ...r, title: getHerNameCategory(r.category)?.title ?? "A retired category" })),
  };
}

/** One Her name game with friends: the standings, and each round's answers (saved by name), best first. */
function herNameFriendsGame({ game, players }: Loaded, viewer: User | null): HerNameFriendsResult {
  const settings = JSON.parse(game.settings) as {
    rounds: { category: string; answers: Record<string, { woman: number; name: string; points: number }> }[];
  };
  const isYou = (p: PlayerRow) => p.user_id === viewer?.id;
  return {
    id: game.id,
    gameType: GAME,
    mode: "friends",
    finishedAt: game.finished_at,
    players: players.map((p) => ({ name: p.display_name, score: p.score, place: p.place, isYou: isYou(p) })),
    rounds: settings.rounds.map((r) => ({
      category: r.category,
      title: getHerNameCategory(r.category)?.title ?? "A retired category",
      answers: players
        .map((p) => {
          const a = r.answers[p.display_name];
          return { name: p.display_name, woman: a?.woman ?? null, womanName: a?.name ?? null, points: a?.points ?? 0, isYou: isYou(p) };
        })
        .sort((a, b) => b.points - a.points),
    })),
  };
}

/** One Wildcard Daily hand (anyone with the link can see it). */
function wildcardGame(loaded: Loaded, viewer: User | null): WildcardGameResult | WildcardFriendsResult | null {
  const { game, players } = loaded;
  if ((JSON.parse(game.settings) as { mode?: string }).mode === "friends") return wildcardFriendsGame(loaded, viewer);
  const player = players[0];
  if (!player) return null;
  const settings = JSON.parse(game.settings) as {
    day: string;
    number: number;
    rounds: { category: string; animal: number | null; name: string | null; points: number }[];
  };
  return {
    id: game.id,
    gameType: WILDCARD,
    day: settings.day,
    number: settings.number,
    total: player.score,
    finishedAt: game.finished_at,
    isYou: viewer?.id === player.user_id,
    rounds: settings.rounds.map((r) => ({ ...r, title: getWildcardCategory(r.category)?.title ?? "A retired category" })),
  };
}

/** One Wildcard game with friends: the standings, and each round's answers (saved by name), best first. */
function wildcardFriendsGame({ game, players }: Loaded, viewer: User | null): WildcardFriendsResult {
  const settings = JSON.parse(game.settings) as {
    mode: "friends";
    rounds: { category: string; answers: Record<string, { animal: number; name: string; points: number }> }[];
  };
  return {
    id: game.id,
    gameType: WILDCARD,
    mode: "friends",
    finishedAt: game.finished_at,
    players: players.map((p) => ({ name: p.display_name, score: p.score, place: p.place, isYou: p.user_id === viewer?.id })),
    rounds: settings.rounds.map((r) => ({
      category: r.category,
      title: getWildcardCategory(r.category)?.title ?? "A retired category",
      answers: players
        .map(({ display_name: name }) => {
          const a = r.answers[name];
          return { name, animal: a?.animal ?? null, animalName: a?.name ?? null, points: a?.points ?? 0 };
        })
        .sort((a, b) => b.points - a.points),
    })),
  };
}

/**
 * What a Dibs game saves in its settings JSON (see dibs.ts and dibs-room.ts). A game with friends keeps only what the
 * stats need (the players' scores and places, in game_players): its words live in the room until the next round.
 */
type SavedDibsSettings =
  { mode: "daily"; day: string; number: number; grid: string; found: string[] } | { mode: "friends"; size: number; seconds: number };

/** One Daily's Dibs game (anyone with the link can see it). Points are worked out again from the grid and theme. */
function dibsGame({ game, players: playerRows }: Loaded, viewer: User | null): DibsGameResult | null {
  const id = game.id;
  const settings = JSON.parse(game.settings) as SavedDibsSettings;
  if (settings.mode !== "daily") return null;
  const record = gridById(settings.grid);
  if (!record) return null;
  // Only the theme words are needed here, not every word in the grid (see scoringGrid).
  const grid = scoringGrid(record);
  const by = playerRows[0]?.display_name ?? "";
  const words = settings.found.map((word) => ({
    word,
    by,
    points: wordPoints(grid, word),
    theme: grid.themeWords.includes(word),
    hidden: word === grid.hidden,
  }));
  return {
    id,
    gameType: "dibs",
    mode: "daily",
    day: settings.day,
    number: settings.number,
    size: record.size,
    seconds: DAILY_SECONDS,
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
      color: i,
    })),
    words,
    hiddenBy: words.find((w) => w.hidden)?.by ?? null,
    missed: bestMissed(grid, new Set(words.map((w) => w.word))),
  };
}

/**
 * One Offside Daily (anyone with the link can see it). Which picks were offside is worked out again from the players'
 * stats; the score is the saved one.
 */
function offsideGame(loaded: Loaded, viewer: User | null): OffsideGameResult | OffsideFriendsResult | null {
  const { game, players } = loaded;
  if ((JSON.parse(game.settings) as { mode: string }).mode === "friends") return offsideFriendsGame(loaded, viewer);
  const player = players[0];
  const settings = JSON.parse(game.settings) as { mode: "daily"; day: string; number: number; question: string; picks: string[] };
  const question = getDailyQuestion(settings.question);
  if (!player || !question) return null;
  // A player who has since left the list shows with no stats.
  const shown = (id: string): OffsidePlayer =>
    getPlayer(id) ?? ({ id, name: id, traits: {}, ...Object.fromEntries(STAT_KEYS.map((k) => [k, 0])) } as OffsidePlayer);
  const picks = settings.picks.map(shown);
  const result = teamResult(picks, question);
  return {
    id: game.id,
    gameType: OFFSIDE,
    mode: "daily",
    day: settings.day,
    number: settings.number,
    finishedAt: game.finished_at,
    isYou: viewer?.id === player.user_id,
    question: roundOf(question),
    picks,
    ...result,
    score: player.score,
    best: question.best.map(shown),
    bestScore: question.bestScore,
  };
}

/** One Offside game with friends: the standings, and each question's picks (saved by name) with their points. */
function offsideFriendsGame({ game, players }: Loaded, viewer: User | null): OffsideFriendsResult {
  const settings = JSON.parse(game.settings) as { mode: "friends"; questions: { id: string; picks: Record<string, string> }[] };
  return {
    id: game.id,
    gameType: OFFSIDE,
    mode: "friends",
    finishedAt: game.finished_at,
    players: players.map((p) => ({ name: p.display_name, score: p.score, place: p.place, isYou: p.user_id === viewer?.id })),
    questions: settings.questions.flatMap(({ id, picks }) => {
      const q = FRIENDS_QUESTIONS.find((f) => f.id === id);
      if (!q) return [];
      const shown = (pid: string) => {
        const p = getPlayer(pid);
        return p ? { id: p.id, name: p.name, most: statOf(p, q), ...(q.limited ? { limited: p[q.limited] } : {}) } : null;
      };
      const answers = players.map(({ display_name: name }) => {
        const player = picks[name] ? getPlayer(picks[name]) : undefined;
        return { name, pick: player ? shown(player.id) : null, points: player ? pickPoints(player, q) : 0 };
      });
      return [
        {
          question: roundOf(q),
          best: shown(q.best[0]),
          answers: answers.sort((a, b) => b.points - a.points),
        },
      ];
    }),
  };
}
