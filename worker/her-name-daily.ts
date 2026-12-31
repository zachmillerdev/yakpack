// Her name's Daily roll call, described for the shared daily code (daily.ts): 5 rounds a day, each a category from
// categories.ts, never two from the same group. The first-name letters are one item, "letter", that becomes a letter for
// the day ("letter-m"), one not used lately. Unlike Slice and Ballpark, there's no room: the browser runs the
// rounds and scores the names (the women list is too big for the Worker), then saves the result (her-name.ts).
import { CATEGORIES, LETTERS, getCategory } from "../src/games/her-name/categories";
import { DAILY_ROUNDS, GAME } from "../src/games/her-name/settings";
import type { DailyGame } from "../src/lib/daily/daily";

const LETTER = "letter";
/** How likely a letter is to be picked, against any other category. */
const LETTER_WEIGHT = 4;
const isLetter = (id: string) => id.startsWith(`${LETTER}-`);

export const HER_NAME_DAILY: DailyGame = {
  game: GAME,
  perDay: DAILY_ROUNDS,
  itemIds: () => [...CATEGORIES.filter((c) => !c.retired && !isLetter(c.id)).map((c) => c.id), LETTER],
  title: (id) => getCategory(id)?.title ?? "A retired category",
  group: (id) => (id === LETTER ? "names" : getCategory(id)?.group),
  // A letter not used lately, or else the one used longest ago.
  concrete: (id, recent) => {
    if (id !== LETTER) return id;
    const ids = LETTERS.map((l) => `${LETTER}-${l.toLowerCase()}`);
    const fresh = ids.filter((l) => !recent.has(l));
    const pool = fresh.length ? fresh : ids.filter((l) => recent.get(l) === Math.max(...ids.map((x) => recent.get(x)!)));
    return pool[Math.floor(Math.random() * pool.length)];
  },
  poolId: (id) => (isLetter(id) ? LETTER : id),
  // About 110 items at 5 a day would run out in 21 days, and groups need some left to choose from. The letters stand for 20
  // categories, so they come back sooner, and more readily once they can: about once a week.
  repeatWindow: (id) => (id === LETTER ? 5 : 16),
  weight: (id) => (id === LETTER ? LETTER_WEIGHT : 1),
  // Remember the letters used long enough to go through all of them.
  concreteRepeatWindow: 500,
};
