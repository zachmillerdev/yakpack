// Hivemind's rules, shared by the browser and the room server: which answers are the same, who scores, and the bets a player has left.
import type { Mode } from "./settings";

/** One player's answer to a round, with their bet. Answers in the same `group` are the same answer. */
export interface Answer {
  playerId: string;
  text: string;
  bet: number;
  /** Its exact answer: the id of the first to give it. These always stay together. */
  home: string;
  /** The answers it's matched with: the `home` of one of them. */
  group: string;
  /** Unique only: the host's ✓ or ✗, when it isn't what the groups say. */
  ruling: boolean | null;
  /** What their bet's multiplied by: 0 if it doesn't score, and in Matching how many said it. */
  times: number;
}

/** Plurals that don't just add an "s", or whose "es" isn't one ("canoes"). */
const PLURALS: Record<string, string> = Object.fromEntries(
  (
    "knives:knife wives:wife lives:life leaves:leaf scarves:scarf shelves:shelf calves:calf halves:half loaves:loaf elves:elf " +
    "wolves:wolf thieves:thief mice:mouse geese:goose teeth:tooth feet:foot children:child people:person men:man women:woman " +
    "snowmen:snowman buses:bus octopuses:octopus walruses:walrus lenses:lens quizzes:quiz canoes:canoe axes:axe"
  )
    .split(" ")
    .map((pair) => pair.split(":")),
);

/** One word, the same whether it's one or many: "berries" and "berry", "dishes" and "dish". */
function singular(word: string): string {
  if (Object.hasOwn(PLURALS, word)) return PLURALS[word]!;
  let w = word;
  if (/(ch|sh|x|ss|zz)es$/.test(w) || (w.endsWith("oes") && w.length > 5)) w = w.slice(0, -2);
  // ("TVs" too: two consonants aren't a word that ends in "s".)
  else if ((w.length > 3 && /[^s]s$/.test(w)) || (/^[^aeiouy\d]{2}s$/.test(w) && w !== "mrs")) w = w.slice(0, -1);
  return w;
}

/** An answer's letters: no capitals, accents, punctuation, spaces, plurals or "a", "the" or "my" at the start. */
function lettersOf(text: string): string {
  const plain = text
    .normalize("NFD")
    // Only from Latin letters: in Japanese or Hindi, a mark makes it another letter.
    .replace(/(\p{Script=Latin})\p{M}+/gu, "$1")
    .normalize("NFC")
    .toLowerCase()
    .replace(/&/g, " and ")
    // (And the hidden marks some emoji have.)
    .replace(/['’.]|\ufe0f|\u20e3/gu, "")
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, " ")
    .trim();
  const words = plain.replace(/^(a|an|the|my|your|some) (?=.)/, "").split(" ");
  // (An answer that's only an emoji has no letters: it's compared as it is.)
  return words.map(singular).join("") || text.trim();
}

/** An answer as it's compared: "berries" is "berry", wherever the spaces are ("cookiedough"). */
const answerKey = (text: string): string => lettersOf(text).replace(/ie/g, "y");

/** One letter added, missing, wrong, or two swapped. */
function oneMistake(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  const [x, y] = [a.slice(i), b.slice(i)];
  return x.slice(1) === y.slice(1) || x.slice(1) === y || x === y.slice(1) || (x[0] === y[1] && x[1] === y[0] && x.slice(2) === y.slice(2));
}

/** Whether two answers are the same. One typo is forgiven in a longer answer, but not in its first letter ("carrot", "parrot"). */
export function sameAnswer(a: string, b: string): boolean {
  const [x, y] = [answerKey(a), answerKey(b)];
  if (x === y) return true;
  const [l, m] = [lettersOf(a), lettersOf(b)];
  if (Math.min(l.length, m.length) < 6 || x[0] !== y[0] || /\d/.test(x + y)) return false;
  // Doubled letters are the easiest to get wrong ("brocolli"), so they're as good as single.
  const [p, q] = [x, y].map((s) => s.replace(/(.)\1/gu, "$1")) as [string, string];
  if (p === q) return true;
  // "Baking" and "biking", "parking" and "packing": one letter is the whole difference.
  if (x.length < 9 && x.length === y.length && x.endsWith("ing") && y.endsWith("ing")) return false;
  // As typed too: "reciept" has two letters swapped, which its key doesn't show.
  return oneMistake(x, y) || oneMistake(l, m);
}

/** An answer as it's locked in, before the reveal. */
export const newAnswer = (playerId: string, text: string, bet: number): Answer => ({
  playerId,
  text,
  bet,
  group: playerId,
  home: playerId,
  ruling: null,
  times: 0,
});

/** The round's answers, with the same ones matched and scored. */
export function groupAnswers(answers: Answer[], mode: Mode): Answer[] {
  const out: Answer[] = [];
  for (const a of answers) {
    const exact = out.find((o) => answerKey(o.text) === answerKey(a.text));
    // It can be the same as two that aren't quite the same as each other: then they're all together, whoever was first.
    const same = new Set(out.filter((o) => sameAnswer(o.text, a.text)).map((o) => o.group));
    const group = [...same][0] ?? a.playerId;
    for (const o of out) if (same.has(o.group)) o.group = group;
    out.push({ ...a, home: exact?.home ?? a.playerId, group });
  }
  return scored(out, mode);
}

/** In Matching, a match pays the bet times how many said it. In Unique, being the only one pays the bet, unless the host says otherwise. */
function scored(answers: Answer[], mode: Mode): Answer[] {
  return answers.map((a) => {
    const said = answers.filter((o) => o.group === a.group).length;
    return { ...a, times: mode === "match" ? (said > 1 ? said : 0) : Number(a.ruling ?? said === 1) };
  });
}

/** What the host can do at the reveal. */
export type Ruling =
  /** Matching: put an answer (its `home`) with another group, or on its own (null). */
  | { type: "match"; home: string; group: string | null }
  /** Unique: whether a player scores. */
  | { type: "rule"; playerId: string; scores: boolean };

/** The answers with a ruling of the host's. The same list if it changes nothing. */
export function ruleOn(answers: Answer[], ruling: Ruling, mode: Mode): Answer[] {
  if (ruling.type === "rule") {
    const { playerId, scores } = ruling;
    if (mode !== "unique" || !answers.some((a) => a.playerId === playerId && a.times > 0 !== scores)) return answers;
    return scored(
      answers.map((a) => (a.playerId === playerId ? { ...a, ruling: scores } : a)),
      mode,
    );
  }
  const { home, group } = ruling;
  const from = answers.find((a) => a.home === home)?.group;
  const rest = answers.filter((a) => a.group === from && a.home !== home);
  if (mode !== "match" || !from || group === from || (group === null ? !rest.length : !answers.some((a) => a.group === group)))
    return answers;
  return scored(
    answers.map((a) => {
      if (a.home === home) return { ...a, group: group ?? home };
      // The group it leaves can't keep its name.
      return a.group === from && from === home ? { ...a, group: rest[0]!.home } : a;
    }),
    mode,
  );
}

/** What a player's answer to a round scored: their bet, times how many said it, or nothing. */
export function pointsOf(answers: Answer[], playerId: string): number {
  const mine = answers.find((a) => a.playerId === playerId);
  return mine ? mine.bet * mine.times : 0;
}

/**
 * The bets a player still has after these rounds, of 1 to `count`. A round they didn't answer (or weren't here for) costs
 * the lowest they had, so everyone always has one for each round left.
 */
export function betsLeft(played: { playerId: string; bet: number }[][], playerId: string, count: number): number[] {
  const left = Array.from({ length: count }, (_, i) => i + 1);
  for (const round of played) {
    const at = left.indexOf(round.find((a) => a.playerId === playerId)?.bet ?? left[0]!);
    left.splice(Math.max(at, 0), 1);
  }
  return left;
}
