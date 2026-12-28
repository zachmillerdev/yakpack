// Hivemind's rules, shared by the browser and the room server: which answers are the same, who scores, and the bets a player has left.
import type { Mode } from "./settings";

/** One player's answer to a round, with their bet. Answers in the same `group` are the same answer. */
export interface Answer {
  playerId: string;
  text: string;
  bet: number;
  /** The group's name: the id of a player in it. */
  group: string;
  /** They score their bet. Worked out from the groups at first; the host has the final say. */
  scores: boolean;
}

/** One word, the same whether it's one or many: "berries" and "berry", "dishes" and "dish". */
function singular(word: string): string {
  let w = word;
  if (/(ch|sh|x|ss|zz)es$/.test(w) || (w.endsWith("oes") && w.length > 5)) w = w.slice(0, -2);
  else if (w.length > 3 && /[^s]s$/.test(w)) w = w.slice(0, -1);
  return w.replace(/ie$/, "y");
}

/** An answer as it's compared: no capitals, accents, punctuation, spaces, plurals or "a", "the" or "my" at the start. */
export function answerKey(text: string): string {
  const plain = text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/['’.]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
  const words = plain.replace(/^(a|an|the|my|your|some) (?=.)/, "").split(" ");
  // (An answer that's only an emoji has no letters: it's compared as it is.)
  return words.map(singular).join("") || text.trim();
}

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
  if (Math.min(x.length, y.length) < 6 || x[0] !== y[0] || /\d/.test(x + y)) return false;
  // Doubled letters are the easiest to get wrong ("brocolli"), so they're as good as single.
  const [p, q] = [x, y].map((s) => s.replace(/(.)\1/gu, "$1")) as [string, string];
  return oneMistake(x, y) || p === q;
}

/**
 * The round's answers, with the same ones grouped, and who scores: in Matching, whoever said the same as someone else; in
 * Unique, whoever didn't.
 */
export function groupAnswers(answers: { playerId: string; text: string; bet: number }[], mode: Mode): Answer[] {
  const out: Answer[] = [];
  for (const { playerId, text, bet } of answers) {
    // An exact match first, so a typo's never preferred to it.
    const same = out.find((o) => answerKey(o.text) === answerKey(text)) ?? out.find((o) => sameAnswer(o.text, text));
    out.push({ playerId, text, bet, group: same?.group ?? playerId, scores: false });
  }
  const alone = (a: Answer) => out.filter((o) => o.group === a.group).length === 1;
  return out.map((a) => ({ ...a, scores: alone(a) === (mode === "unique") }));
}

/** The answers with the host's ruling on one player's. The same list if it changes nothing. */
export function ruleOn(answers: Answer[], playerId: string, scores: boolean): Answer[] {
  if (!answers.some((a) => a.playerId === playerId && a.scores !== scores)) return answers;
  return answers.map((a) => (a.playerId === playerId ? { ...a, scores } : a));
}

/** What a player's answer to a round scored: their bet, or nothing. */
export function pointsOf(answers: Answer[], playerId: string): number {
  const mine = answers.find((a) => a.playerId === playerId);
  return mine?.scores ? mine.bet : 0;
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
