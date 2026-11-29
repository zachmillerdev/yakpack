// Her name's Daily roll call, described for the shared daily code (daily.ts): 3 rounds a day, each a category from
// categories.ts, an easy one, then a medium one, then a hard one (levelOf), never two from the same group. The first-name letters are one item, "letter", that becomes a letter
// for the day ("letter-m"), the one used longest ago. Unlike Slice and Ballpark, there's no room: the browser runs the
// rounds and scores the names (the women list is too big for the Worker), then saves the result (her-name.ts).
import { CATEGORIES, LETTERS, LEVELS, getCategory, levelOf } from "../src/games/her-name/categories";
import { DAILY_ROUNDS, GAME } from "../src/games/her-name/settings";
import type { DailyGame } from "../src/lib/daily/daily";

const LETTER = "letter";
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
  // The letters are all medium.
  slot: (id) => LEVELS.indexOf(levelOf(id === LETTER ? "letter-m" : id)),
  // Letters come round about every 3 weeks, so remember them long enough to go through all of them.
  concreteRepeatWindow: 500,
};
