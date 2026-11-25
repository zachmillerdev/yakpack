// Offside's Daily, described for the shared daily code (daily.ts): one question a day (most goals with a limit on
// titles, or Spanish players only, say), for a team of 5. No room: the browser plays it and the server scores the team when it's saved (offside.ts).
import { DAILY_QUESTIONS, getDailyQuestion, questionTitle, ruleText } from "../src/games/offside/data";
import { GAME, REPEAT_WINDOW } from "../src/games/offside/settings";
import type { DailyGame } from "../src/lib/daily/daily";

export const OFFSIDE_DAILY: DailyGame = {
  game: GAME,
  perDay: 1,
  itemIds: () => DAILY_QUESTIONS.map((q) => q.id),
  repeatWindow: REPEAT_WINDOW,
  title: (id) => {
    const q = getDailyQuestion(id);
    return q ? `${questionTitle(q)}, ${ruleText(q).replace(/^Max/, "max")}` : "A retired question";
  },
};
