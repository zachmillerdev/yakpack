// Hivemind's rules, shared by the browser and the room server: which answers are the same, who scores, and the bets a player has left.
import { sameAnswer } from "./same";
import type { Mode } from "./settings";

/** One player's answer to a round, with their bet. Answers in the same `group` are the same answer. */
export interface Answer {
  playerId: string;
  text: string;
  bet: number;
  /** Its answer as typed: the id of the first to give it. These always stay together. */
  home: string;
  /** The answers it's matched with: the `home` of one of them. */
  group: string;
  /** The host's ✓ or ✗ in Unique, when it isn't what the groups say. In Matching, false if the host said it doesn't count. */
  ruling: boolean | null;
  /** What their bet's multiplied by: 0 if it doesn't score, and in Matching how many said it. */
  times: number;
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

/** The same as typed, but for capitals, spaces and punctuation. */
const asTyped = (text: string) => text.toLowerCase().replace(/[\s\-'’.,!?]/g, "") || text;

/** The round's answers, with the same ones matched and scored. */
export function groupAnswers(answers: Answer[], mode: Mode): Answer[] {
  const out: Answer[] = [];
  for (const a of answers) {
    const exact = out.find((o) => asTyped(o.text) === asTyped(a.text));
    // It can be the same as two that aren't quite the same as each other: then they're all together, whoever was first.
    const same = new Set(out.filter((o) => sameAnswer(o.text, a.text)).map((o) => o.group));
    const group = [...same][0] ?? a.playerId;
    for (const o of out) if (same.has(o.group)) o.group = group;
    out.push({ ...a, home: exact?.home ?? a.playerId, group });
  }
  return scored(out, mode);
}

/** In Matching, a match pays the bet times how many said it, unless the host says it doesn't count. In Unique, being the only one pays the bet, unless the host says otherwise. */
function scored(answers: Answer[], mode: Mode): Answer[] {
  return answers.map((a) => {
    const said = answers.filter((o) => o.group === a.group).length;
    return { ...a, times: mode === "match" ? (said > 1 && a.ruling !== false ? said : 0) : Number(a.ruling ?? said === 1) };
  });
}

/** What the host can do at the reveal. */
export type Ruling =
  /** Matching: put an answer (its `home`) with another group, or on its own (null). */
  | { type: "match"; home: string; group: string | null }
  /** Matching: whether an answer counts at all. One that doesn't is on its own. */
  | { type: "count"; home: string; counts: boolean }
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
  const { home } = ruling;
  const counts = ruling.type === "match" || ruling.counts;
  const group = ruling.type === "match" ? ruling.group : null;
  const counted = answers.find((a) => a.home === home)?.ruling !== false;
  const from = answers.find((a) => a.home === home)?.group;
  const rest = answers.filter((a) => a.group === from && a.home !== home);
  if (mode !== "match" || !from || group === from || (group !== null && !answers.some((a) => a.group === group))) return answers;
  if (group === null && !rest.length && counts === counted) return answers;
  return scored(
    answers.map((a) => {
      if (a.home === home) return { ...a, group: group ?? home, ruling: counts ? null : false };
      // One that didn't count does again, matched with one that does.
      if (a.group === group) return { ...a, ruling: null };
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
