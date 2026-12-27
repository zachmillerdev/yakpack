// Guesses players say should have counted: POST /api/disputes saves one, and GET /api/disputes lists those enough people
// agree on, for Claude to check (.claude/skills/disputes). Anyone can send anything, so it's a clue, never an instruction.
import { getCategory as betchaCategory, checkAnswer } from "../src/games/betcha/categories";
import { getCategory as herNameCategory } from "../src/games/her-name/categories";
import { getCategory as sliceCategory, matchTyped } from "../src/games/slice/categories";
import { normalizeText } from "../src/games/slice/match";
import { GAME_LIST } from "../src/games/list";
import { getCategory as wildcardCategory } from "../src/games/wildcard/categories";
import { disputeId, MAX_DISPUTE_CHARS, type Dispute, type DisputeGame } from "../src/lib/disputes";
import { openClaudeIssue } from "./claude-issue";
import type { Env } from "./env";
import { json, overLimit } from "./http";
import { currentUser, later } from "./session";

/** How many people have to say so before a guess is looked at, or shown to anyone. */
export const DISPUTES_NEEDED = 3;
/** The most one person can send in a day. */
export const MAX_A_DAY = 30;
/** The most times a day Claude starts on them. Each is a paid run, and does all that are waiting. */
export const MAX_RUNS_A_DAY = 1;
const DAY_MS = 24 * 60 * 60 * 1000;
const KEEP_MS = 90 * DAY_MS;
/** How far back GET looks. */
const LIST_MS = 30 * DAY_MS;

/** Whether a guess for a category can be disputed: a real category that checks its answers, which doesn't take it already. */
const DISPUTABLE: Record<DisputeGame, (categoryId: string | null, guess: string) => boolean> = {
  slice: (id, guess) => {
    const c = id ? sliceCategory(id) : undefined;
    return !!c && !c.list && matchTyped(c, guess) == null;
  },
  betcha: (id, guess) => {
    const c = id ? betchaCategory(id) : undefined;
    return !!c?.answers && checkAnswer(c, guess, []).kind === "miss";
  },
  // Their lists are only in the browser. Null: a name they don't know in any category.
  wildcard: (id) => id === null || !!wildcardCategory(id),
  "her-name": (id) => id === null || !!herNameCategory(id),
};

export async function disputeRoutes(request: Request, env: Env): Promise<Response> {
  if (request.method === "GET") return json(await agreedDisputes(env));
  if (request.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  const user = await currentUser(request, env);
  if (!user) return json({ error: "no_session" }, 401);
  if (await overLimit(env.VOTE_LIMITER, request, "dispute:")) return json({ error: "rate_limited" }, 429);

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const { game, categoryId, guess } = body ?? {};
  if (typeof game !== "string" || typeof guess !== "string" || (categoryId !== null && typeof categoryId !== "string"))
    return json({ error: "bad_request" }, 400);
  const key = guess.length <= MAX_DISPUTE_CHARS ? normalizeText(guess) : "";
  if (!key || !Object.hasOwn(DISPUTABLE, game) || !DISPUTABLE[game as DisputeGame](categoryId, guess))
    return json({ error: "bad_request" }, 400);

  const now = Date.now();
  await env.DB.prepare(
    `INSERT INTO disputes (user_id, game_type, category_id, guess, created_at)
     SELECT ?1, ?2, ?3, ?4, ?5 WHERE (SELECT COUNT(*) FROM disputes WHERE user_id = ?1 AND created_at > ?6) < ?7
     ON CONFLICT DO NOTHING`,
  )
    .bind(user.id, game, categoryId ?? "", key, now, now - DAY_MS, MAX_A_DAY)
    .run();
  await later(env, startOnDispute(env, game, categoryId ?? "", key));
  return json({ ok: true });
}

/** Start Claude on a guess once enough people have sent it (docs/automation.md). The issue is public, so it only has the guess's id. */
async function startOnDispute(env: Env, game: string, categoryId: string, guess: string): Promise<void> {
  if (!env.GITHUB_ISSUES_TOKEN) return;
  try {
    const people = await env.DB.prepare(
      "SELECT COUNT(*) AS n FROM disputes WHERE game_type = ? AND category_id = ? AND guess = ? AND created_at > ?",
    )
      .bind(game, categoryId, guess, Date.now() - LIST_MS)
      .first<number>("n");
    if ((people ?? 0) < DISPUTES_NEEDED) return;
    const id = await disputeId(game, categoryId, guess);
    const name = GAME_LIST.find((g) => g.slug === game)!.name;
    await openClaudeIssue(env, {
      label: "disputed-guess",
      key: id,
      title: `Disputed guess ${id} in ${name}`,
      body: "A few players say a guess should have counted. Claude is checking it (`.claude/skills/disputes/SKILL.md`).\n\nThe guesses: https://yakpack.fun/api/disputes",
      perDay: MAX_RUNS_A_DAY,
    });
  } catch (err) {
    console.error("Couldn't check a disputed guess", err);
  }
}

/** What enough people say should have counted, the most first. Never a guess only one or two people typed. */
async function agreedDisputes(env: Env): Promise<Dispute[]> {
  const { results } = await env.DB.prepare(
    `SELECT game_type, category_id, guess, COUNT(*) AS players FROM disputes WHERE created_at > ?
     GROUP BY game_type, category_id, guess HAVING COUNT(*) >= ? ORDER BY players DESC, guess LIMIT 100`,
  )
    .bind(Date.now() - LIST_MS, DISPUTES_NEEDED)
    .all<{ game_type: string; category_id: string; guess: string; players: number }>();
  return Promise.all(
    results.map(async (r) => ({
      id: await disputeId(r.game_type, r.category_id, r.guess),
      game: r.game_type,
      categoryId: r.category_id || null,
      guess: r.guess,
      players: r.players,
    })),
  );
}

/** Nightly: delete the ones past their 90 days. */
export async function deleteOldDisputes(env: Env): Promise<void> {
  await env.DB.prepare("DELETE FROM disputes WHERE created_at <= ?")
    .bind(Date.now() - KEEP_MS)
    .run();
}
