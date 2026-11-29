// Offside's Daily, described for the shared daily code (daily.ts): one question a day (most goals with a limit on
// titles, or Spanish players only, say), for a team of 5. No room: the browser plays it and the server scores the team when it's saved (offside.ts).
//
// A day first picks a kind of round (goals, Europe, transfer fees…: see `kindOf`), one not used in the last KIND_REPEAT_WINDOW
// days, then one of its questions not used in the last REPEAT_WINDOW. So goals, with the most questions, don't take
// over.
import { DAILY_QUESTIONS, getDailyQuestion, kindOf, questionLine, ruleText } from "../src/games/offside/data";
import { GAME, KIND_REPEAT_WINDOW, REPEAT_WINDOW } from "../src/games/offside/settings";
import type { DailyGame } from "../src/lib/daily/daily";

const KINDS = [...new Set(DAILY_QUESTIONS.map(kindOf))];

export const OFFSIDE_DAILY: DailyGame = {
  game: GAME,
  perDay: 1,
  itemIds: () => KINDS,
  repeatWindow: KIND_REPEAT_WINDOW,
  concrete: (kind, recent) => {
    const all = DAILY_QUESTIONS.filter((q) => kindOf(q) === kind);
    const fresh = all.filter((q) => !recent.has(q.id));
    const from = fresh.length ? fresh : all;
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
