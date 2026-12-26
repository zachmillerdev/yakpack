// Likes and dislikes on game categories. Each person (guest user) gets one vote per category, and can't change it.
import { getCategory } from "../src/games/slice/categories";
import type { CategoryVote, MyVotes } from "../src/lib/apiTypes";
import type { Env } from "./env";
import type { User } from "./session";

/** Which categories exist, per game, so votes can't be cast on made-up ids. */
const CATEGORY_EXISTS: Record<string, (id: string) => boolean> = {
  slice: (id) => !!getCategory(id),
};

const toVote = (n: number): CategoryVote => (n > 0 ? "like" : "dislike");

/** GET /api/me/votes?type=slice: every vote you've cast in one game, by category id. */
export async function myVotes(env: Env, user: User, gameType: string): Promise<MyVotes> {
  const { results } = await env.DB.prepare("SELECT category_id, vote FROM category_votes WHERE user_id = ? AND game_type = ?")
    .bind(user.id, gameType)
    .all<{ category_id: string; vote: number }>();
  return Object.fromEntries(results.map((r) => [r.category_id, toVote(r.vote)]));
}

/**
 * POST /api/votes {type, categoryId, vote}: record a vote, unless you've already voted on that category. Returns
 * the vote that stands (your earlier one, if there was one), or null if the request isn't valid.
 */
export async function castVote(env: Env, user: User, body: unknown): Promise<CategoryVote | null> {
  const { type, categoryId, vote } = (body ?? {}) as { type?: unknown; categoryId?: unknown; vote?: unknown };
  if (typeof type !== "string" || typeof categoryId !== "string" || (vote !== "like" && vote !== "dislike")) return null;
  if (!Object.hasOwn(CATEGORY_EXISTS, type) || !CATEGORY_EXISTS[type](categoryId)) return null;
  // One trip: save it, then read back the vote that stands.
  const [, read] = await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO category_votes (user_id, game_type, category_id, vote, created_at) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT (user_id, game_type, category_id) DO NOTHING`,
    ).bind(user.id, type, categoryId, vote === "like" ? 1 : -1, Date.now()),
    env.DB.prepare("SELECT vote FROM category_votes WHERE user_id = ? AND game_type = ? AND category_id = ?").bind(
      user.id,
      type,
      categoryId,
    ),
  ]);
  const stored = (read.results[0] as { vote: number } | undefined)?.vote;
  return stored == null ? null : toVote(stored);
}
