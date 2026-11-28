// Ballpark's Daily, described for the shared daily code (daily.ts): 5 questions a day, of 5 different kinds, from every
// fixed question plus each kind of generated question (each as likely as any one fixed question, as in a room's games). A
// generated kind gets its own random numbers for the day ("iq:" becomes, say, "iq:130"). The game itself runs in a
// one-player BallparkRoom (ballpark-room.ts).
import { DAILY_GAME, DAILY_QUESTIONS } from "../src/games/ballpark/dailySettings";
import { TEMPLATES, resolveQuestion } from "../src/games/ballpark/generated";
import { QUESTIONS } from "../src/games/ballpark/questions";
import type { DailyGame } from "../src/lib/daily/daily";

const templateFor = (id: string) => TEMPLATES.find((t) => id.startsWith(t.prefix));

/** A question's kind ("Cost of things"); for a generated kind, the kind its questions have. */
export function kindOf(id: string): string | undefined {
  const t = templateFor(id);
  return resolveQuestion(t ? `${t.prefix}${t.random(() => 0.5)}` : id)?.kind;
}

export const BALLPARK_DAILY: DailyGame = {
  game: DAILY_GAME,
  perDay: DAILY_QUESTIONS,
  itemIds: () => [...QUESTIONS.map((q) => q.id), ...TEMPLATES.map((t) => t.prefix)],
  title: (id) => resolveQuestion(id)?.prompt ?? "A retired question",
  concrete: (id) => {
    const t = templateFor(id);
    return t && id === t.prefix ? `${t.prefix}${t.random(Math.random)}` : id;
  },
  poolId: (id) => templateFor(id)?.prefix ?? id,
  // A day's 5 questions are 5 different kinds (not a run of "what percent of US federal spending goes to…").
  group: kindOf,
};
