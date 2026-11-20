// Offside's Daily routes (see the list at the top of index.ts). The browser plays the day's question; the server hands
// it out and, when the team is saved, checks the players are real and works out the score itself.
//   GET  /api/offside/daily/:day/question Just a day's question, for the home card (doesn't start anything)
//   POST /api/offside/daily/:day/start    Start a day's Daily: its question (counts toward your streak)
//   POST /api/offside/daily/:day/finish   Your team: { picks: ["Alan Shearer", …] } (Wikipedia titles, in pick order)
import type { Env } from "./env";
import { currentUser } from "./session";
import { finishPlayStatements, getDay, hasFinished, startPlay } from "./daily";
import { saveGameSummary } from "./history";
import { OFFSIDE_DAILY } from "./offside-daily";
import { getDailyQuestion, getPlayer, knows } from "../src/games/offside/data";
import { GAME, TEAM_SIZE, score } from "../src/games/offside/settings";
import { DAY_PATTERN } from "../src/lib/daily/daily";

const json = (body: unknown, status = 200) => Response.json(body, { status });

/** An Offside address, or null if it isn't one. */
export async function offsideRoutes(request: Request, env: Env, pathname: string): Promise<Response | null> {
  const q = pathname.match(/^\/api\/offside\/daily\/([0-9-]+)\/question$/);
  if (q && DAY_PATTERN.test(q[1])) {
    if (request.method !== "GET") return json({ error: "method_not_allowed" }, 405);
    const row = await getDay(env, OFFSIDE_DAILY, q[1]);
    const question = row ? getDailyQuestion(row.itemIds[0]) : null;
    if (!question) return json({ error: "not_found" }, 404);
    const { best: _best, bestScore: _bestScore, ...shown } = question;
    return json({ question: shown, number: row!.number });
  }
  const m = pathname.match(/^\/api\/offside\/daily\/([0-9-]+)\/(start|finish)$/);
  if (!m || !DAY_PATTERN.test(m[1])) return null;
  if (request.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  const user = await currentUser(request, env);
  if (!user) return json({ error: "no_session" }, 401);
  const day = m[1];
  const row = await getDay(env, OFFSIDE_DAILY, day);
  const question = row ? getDailyQuestion(row.itemIds[0]) : null;
  if (!row || !question) return json({ error: "not_found" }, 404);
  if (await hasFinished(env, GAME, day, user)) return json({ error: "finished" }, 409);
  // The best answer stays on the server until the results.
  const { best: _best, bestScore: _bestScore, ...shown } = question;
  if (m[2] === "start") {
    await startPlay(env, GAME, day, user.id);
    return json({ question: shown, number: row.number });
  }

  const body = (await request.json().catch(() => null)) as { picks?: unknown } | null;
  const picks = body?.picks;
  // Five different real players, each with the round's two stats known.
  const usable = (p: unknown) => typeof p === "string" && !!getPlayer(p) && knows(getPlayer(p)!, question);
  if (!Array.isArray(picks) || picks.length !== TEAM_SIZE || !picks.every(usable)) return json({ error: "bad_request" }, 400);
  if (new Set(picks).size !== picks.length) return json({ error: "bad_request" }, 400);
  const team = (picks as string[]).map((id) => getPlayer(id)!);
  const total = team.reduce((n, p) => n + p[question.most], 0);
  const used = team.reduce((n, p) => n + p[question.limited], 0);
  const points = score(total, used, question.limit);
  await startPlay(env, GAME, day, user.id);
  const finishedAt = Date.now();
  const gameId = await saveGameSummary(
    env,
    {
      gameType: GAME,
      settings: { mode: "daily", day, number: row.number, question: question.id, picks },
      startedAt: finishedAt,
      finishedAt,
      players: [{ userId: user.id, name: user.displayName || "You", score: points }],
      keepDisplayNames: true,
    },
    (id) => finishPlayStatements(env, { game: GAME, day, userId: user.id, total: points, scores: [points], gameId: id, finishedAt }),
  );
  return json({ gameId, total: points });
}
