// Wildcard's Daily hand, described for the shared daily code (daily.ts): 5 rounds a day, one category for each place
// in order (an animal group, a place, a trait or status, a name rule, a wild one: SLOTS in categories.ts), never two
// from the same overlap group. The first letters ("Starts with B") are one item, "letter", that becomes a letter for
// the day, the one used longest ago. Like Her name, there's no room: the browser runs the rounds and judges the
// answers (the animal list is too big for the Worker), then saves the result (wildcard.ts).
import { CATEGORIES, familyOf, getCategory, slotOf } from "../src/games/wildcard/categories";
import { DAILY_ROUNDS, GAME } from "../src/games/wildcard/settings";
import type { DailyGame } from "../src/lib/daily/daily";

const LETTER = "letter";
const isLetter = (id: string) => getCategory(id)?.kind === "letter";
const LETTERS = CATEGORIES.filter((c) => c.kind === "letter" && !c.retired).map((c) => c.id);

export const WILDCARD_DAILY: DailyGame = {
  game: GAME,
  perDay: DAILY_ROUNDS,
  itemIds: () => [...CATEGORIES.filter((c) => c.kind !== "letter" && !c.retired).map((c) => c.id), LETTER],
  title: (id) => getCategory(id)?.title ?? "A retired category",
  group: (id) => (id === LETTER ? undefined : getCategory(id)?.group),
  // A letter not used lately, or else the one used longest ago.
  concrete: (id, recent) => {
    if (id !== LETTER) return id;
    const fresh = LETTERS.filter((l) => !recent.has(l));
    const furthest = Math.max(...LETTERS.map((l) => recent.get(l) ?? 0));
    const pool = fresh.length ? fresh : LETTERS.filter((l) => recent.get(l) === furthest);
    return pool[Math.floor(Math.random() * pool.length)];
  },
  poolId: (id) => (isLetter(id) ? LETTER : id),
  slot: (id) => (id === LETTER ? 3 : slotOf(getCategory(id)!)),
  // Letters come round about every few weeks, so remember them long enough to go through all of them.
  concreteRepeatWindow: 500,
  // The colour words ("Red in the name") feel alike: one a week at most.
  family: (id) => {
    const c = id === LETTER ? undefined : getCategory(id);
    return c && familyOf(c) === "colour" ? "colour" : undefined;
  },
  familyWindow: 6,
};
