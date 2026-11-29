// Offside's Daily, described for the shared daily code (daily.ts): one question a day (most goals with a limit on
// titles, or Spanish players only, say), for a team of 5. No room: the browser plays it and the server scores the team when it's saved (offside.ts).
//
// A day first picks a kind of round (goals, Europe, transfer fees…: see `kindOf`), one not used in the last KIND_REPEAT_WINDOW
// days, then one of its questions not used in the last REPEAT_WINDOW. So goals, with the most questions, don't take
// over. And its prompt ("Most Premier League appearances") can't have been asked in the last PROMPT_REPEAT_WINDOW days,
// though appearances come up in other kinds too ("Everton only", "2015–16 to 2019–20").
import { DAILY_QUESTIONS, getDailyQuestion, kindOf, questionLine, ruleText, type Question } from "../src/games/offside/data";
import { GAME, KIND_REPEAT_WINDOW, PROMPT_REPEAT_WINDOW, REPEAT_WINDOW } from "../src/games/offside/settings";
import type { DailyGame } from "../src/lib/daily/daily";

const KINDS = [...new Set(DAILY_QUESTIONS.map(kindOf))];

/** Whether a question's prompt wasn't asked in the last PROMPT_REPEAT_WINDOW days (`recent`: question ids, days away). */
const freshPrompt = (q: Question, recent: Map<string, number>) =>
  ![...recent].some(([id, apart]) => apart <= PROMPT_REPEAT_WINDOW && getDailyQuestion(id)?.most === q.most);

export const OFFSIDE_DAILY: DailyGame = {
  game: GAME,
  perDay: 1,
  itemIds: () => KINDS,
  repeatWindow: KIND_REPEAT_WINDOW,
  fits: (kind, recent) => DAILY_QUESTIONS.some((q) => kindOf(q) === kind && freshPrompt(q, recent)),
  // A question with a fresh prompt, and not used itself lately, if there's one.
  concrete: (kind, recent) => {
    const all = DAILY_QUESTIONS.filter((q) => kindOf(q) === kind);
    const prompts = all.filter((q) => freshPrompt(q, recent));
    const pool = prompts.length ? prompts : all;
    const fresh = pool.filter((q) => !recent.has(q.id));
    const from = fresh.length ? fresh : pool;
    return from[Math.floor(Math.random() * from.length)].id;
  },
  concreteRepeatWindow: REPEAT_WINDOW,
  poolId: (id) => {
    const q = getDailyQuestion(id);
    return q ? kindOf(q) : id;
  },
  title: (id) => {
    const q = getDailyQuestion(id);
    return q ? `${questionLine(q)}, ${ruleText(q).replace(/^Max/, "max")}` : "A retired question";
  },
};
