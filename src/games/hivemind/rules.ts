// Hivemind's rules, shared by the browser and the room server: which answers are the same, who scores, and the bets a player has left.
import type { Mode } from "./settings";

/** One player's answer to a round, with their bet. Answers in the same `group` are the same answer. */
export interface Answer {
  playerId: string;
  text: string;
  bet: number;
  /** The group's name: the id of a player in it. The host can join two groups. */
  group: string;
  /** The group it was put in at first, to go back to. */
  home: string;
  /** The host's ruling, when it isn't what the groups say. */
  ruling: boolean | null;
  /** What their bet's multiplied by: 0 if it doesn't score, and in Matching how many said it. */
  times: number;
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

/** The round's answers, with the same ones grouped and scored. */
export function groupAnswers(answers: Answer[], mode: Mode): Answer[] {
  const out: Answer[] = [];
  for (const a of answers) {
    // An exact match first, so a typo's never preferred to it.
    const same = out.find((o) => answerKey(o.text) === answerKey(a.text)) ?? out.find((o) => sameAnswer(o.text, a.text));
    const group = same?.group ?? a.playerId;
    out.push({ ...a, group, home: group });
  }
  return scored(out, mode);
}

/**
 * Who scores, and how much: in Matching, whoever said the same as someone else, times how many said it; in Unique, whoever
 * didn't. Someone the host ruled out isn't a match for anyone.
 */
function scored(answers: Answer[], mode: Mode): Answer[] {
  const scores = (a: Answer) => {
    if (a.ruling !== null) return a.ruling;
    const others = answers.filter((o) => o.group === a.group && o !== a);
    return mode === "unique" ? !others.length : others.some((o) => o.ruling !== false);
  };
  return answers.map((a) => {
    const times = !scores(a) ? 0 : mode === "unique" ? 1 : answers.filter((o) => o.group === a.group && scores(o)).length;
    return { ...a, times };
  });
}

/** What the host can do at the reveal: say whether a player scores, that two groups are the same answer, or that they aren't after all. */
export type Ruling =
  { type: "rule"; playerId: string; scores: boolean } | { type: "join"; group: string; to: string } | { type: "split"; group: string };

/** The answers with a ruling of the host's. The same list if it changes nothing. */
export function ruleOn(answers: Answer[], ruling: Ruling, mode: Mode): Answer[] {
  const has = (group: string) => answers.some((a) => a.group === group);
  if (ruling.type === "rule") {
    const { playerId, scores } = ruling;
    const as = (value: boolean | null) =>
      scored(
        answers.map((a) => (a.playerId === playerId ? { ...a, ruling: value } : a)),
        mode,
      );
    const says = (list: Answer[]) => list.some((a) => a.playerId === playerId && a.times > 0 === scores);
    if (!answers.some((a) => a.playerId === playerId) || says(answers)) return answers;
    // Back to what the groups say if that's enough, so a mark that's taken back leaves nothing behind.
    const plain = as(null);
    if (says(plain)) return plain;
    // In Matching, nobody scores without a match.
    return mode === "match" && scores ? answers : as(scores);
  }
  if (mode === "unique") return answers;
  if (ruling.type === "join") {
    const { group, to } = ruling;
    if (group === to || !has(group) || !has(to)) return answers;
    const joined = answers.map((a) => (a.group === group || a.group === to ? { ...a, group: to } : a));
    return scored(joined, mode);
  }
  if (!isJoined(answers, ruling.group)) return answers;
  return scored(
    answers.map((a) => (a.group === ruling.group ? { ...a, group: a.home } : a)),
    mode,
  );
}

/** The host joined other answers to this group. */
export const isJoined = (answers: Answer[], group: string) => answers.some((a) => a.group === group && a.home !== group);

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
