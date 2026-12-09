// Wildcard's routes (see the list at the top of index.ts). The Daily hand runs in the browser, which holds the animal
// list and judges answers; these save what it reports. Nothing here can check an answer fits (the list isn't on the
// server), only that the request has the right shape, which is all the trust the game needs.
//   POST /api/wildcard/daily/:day/start    Starting a day's hand (counts toward your streak; once only)
//   POST /api/wildcard/daily/:day/finish   Each round's answer (a Wikidata number and name, or null) and points
import type { Env } from "./env";
import { currentUser, later } from "./session";
import { finishPlayStatements, getDay, hasFinished, startPlay, startPlayStatement } from "./daily";
import { saveGameSummary } from "./history";
import { WILDCARD_DAILY } from "./wildcard-daily";
import { GAME, isSuit, TIERS, type Suit } from "../src/games/wildcard/settings";
import { DAY_PATTERN } from "../src/lib/daily/daily";

const json = (body: unknown, status = 200) => Response.json(body, { status });

const POINTS = new Set<number>([0, ...TIERS.map((t) => t.points)]);
const isAnimalId = (v: unknown): v is number => Number.isInteger(v) && (v as number) > 0 && (v as number) < 1e10;

export interface WildcardRound {
  category: string;
  /** The animal that counted (its Wikidata number), or null for no answer. */
  animal: number | null;
  /** Its name, as shown, so results pages needn't load the whole list. */
  name: string | null;
  points: number;
  /** Its card's suit (its group), so results pages can draw the card. Missing on hands saved before suits. */
  suit?: Suit;
}

/** A Wildcard address, or null if it isn't one. */
export async function wildcardRoutes(request: Request, env: Env, pathname: string): Promise<Response | null> {
  const m = pathname.match(/^\/api\/wildcard\/daily\/([0-9-]+)\/(start|finish)$/);
  if (!m || !DAY_PATTERN.test(m[1])) return null;
  if (request.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  const user = await currentUser(request, env);
  if (!user) return json({ error: "no_session" }, 401);
  const day = m[1];
  const [row, finished] = await Promise.all([getDay(env, WILDCARD_DAILY, day), hasFinished(env, GAME, day, user)]);
  if (!row) return json({ error: "not_found" }, 404);
  if (finished) return json({ error: "finished" }, 409);
  if (m[2] === "start") {
    // Saved after the response: the main database may be far away, and finishing records the start too.
    await later(env, startPlay(env, GAME, day, user.id));
    return json({ categories: row.itemIds });
  }
  const rounds = parseRounds(await request.json().catch(() => null), row.itemIds);
  if (!rounds) return json({ error: "bad_request" }, 400);
  const total = rounds.reduce((sum, r) => sum + r.points, 0);
  const finishedAt = Date.now();
  const gameId = await saveGameSummary(
    env,
    {
      gameType: GAME,
      settings: { mode: "daily", day, number: row.number, rounds },
      startedAt: finishedAt,
      finishedAt,
      players: [{ userId: user.id, name: user.displayName || "You", score: total }],
      keepDisplayNames: true,
    },
    // Finishing without starting (a lost request) starts it too, so the play exists to finish.
    (id) => [
      startPlayStatement(env, GAME, day, user.id),
      ...finishPlayStatements(env, {
        game: GAME,
        day,
        userId: user.id,
        total,
        scores: rounds.map((r) => r.points),
        gameId: id,
        finishedAt,
      }),
    ],
  );
  return json({ gameId, total });
}

/**
 * `{ rounds: [{ category, animal, name, points }, …] }` for the day's categories, in any order, or null if it isn't that.
 * A day's category missing from the rounds counts as no answer.
 */
export function parseRounds(body: unknown, categories: string[]): WildcardRound[] | null {
  const rounds = (body as { rounds?: unknown } | null)?.rounds;
  if (!Array.isArray(rounds) || rounds.length > categories.length) return null;
  const byCategory = new Map<string, WildcardRound>();
  for (const r of rounds as Partial<WildcardRound>[]) {
    const { category, animal, name, points, suit } = r ?? {};
    if (typeof category !== "string" || !categories.includes(category) || byCategory.has(category)) return null;
    if (!Number.isInteger(points) || !POINTS.has(points as number)) return null;
    if (animal !== null && !isAnimalId(animal)) return null;
    if (animal === null ? points !== 0 || name != null : typeof name !== "string" || !name || name.length > 120) return null;
    byCategory.set(category, {
      category,
      animal: animal as number | null,
      name: (name as string | null) ?? null,
      points: points as number,
      ...(animal !== null && isSuit(suit) ? { suit } : {}),
    });
  }
  return categories.map((category) => byCategory.get(category) ?? { category, animal: null, name: null, points: 0 });
}
