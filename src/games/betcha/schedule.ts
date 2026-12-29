// The order of a game's face-offs. With up to 4 players, a round is every pair facing off once; in the next round the
// other player of each pair bids first. With more, that's too many (28 with 8), so each player faces two others a round,
// bidding first against one of them, and the next round brings new opponents.
import { TWO_EACH_FROM } from "./settings";

/** Who faces off, `a` bidding first, and in which round (0 first). */
export interface Pairing {
  a: string;
  b: string;
  round: number;
}

/** Up to 4 players: every pair once, as indexes into the players: who bids first, then the other. */
const ROUND: Record<number, [number, number][]> = {
  2: [[0, 1]],
  3: [
    [0, 1],
    [2, 0],
    [1, 2],
  ],
  4: [
    [0, 1],
    [2, 3],
    [0, 2],
    [1, 3],
    [3, 0],
    [1, 2],
  ],
};

/**
 * Two each: a round seats everyone in a circle, and each bids first against the next one round. These are how many
 * seats on "next" is, for each round. (Five players have all met after two rounds, so the third is the first one
 * backwards: the other player bids first.)
 */
const STEPS: Record<number, number[]> = { 5: [1, 2, 4], 6: [1, 2], 7: [1, 2, 3], 8: [1, 2, 3] };
/** Six players' third round, in seat order: the three pairs who haven't met, and three who have, the other bidding first. */
const SIX_LAST = [0, 5, 2, 1, 4, 3];

function twoEach(players: string[], round: number): Pairing[] {
  const step = STEPS[players.length]?.[round];
  const seats = step ? players : SIX_LAST.map((i) => players[i]);
  return seats.map((a, i) => ({ a, b: seats[(i + (step ?? 1)) % seats.length], round }));
}

const clash = (p: Pairing, q: Pairing | undefined) => !!q && (p.a === q.a || p.a === q.b || p.b === q.a || p.b === q.b);

/**
 * `left` in an order to follow `played`: nobody twice in a row where that can be helped, and those who've waited longest
 * first.
 */
function spread(left: Pairing[], played: Pairing[]): Pairing[] {
  const waited = ({ a, b }: Pairing, before: Pairing[]) =>
    [a, b].reduce((sum, id) => sum - before.map((p) => p.a === id || p.b === id).lastIndexOf(true), 0);
  const order = (rest: Pairing[], before: Pairing[]): Pairing[] | null => {
    if (!rest.length) return [];
    const next = rest.filter((p) => !clash(p, before.at(-1))).sort((p, q) => waited(q, before) - waited(p, before));
    for (const p of next) {
      const after = order(
        rest.filter((q) => q !== p),
        [...before, p],
      );
      if (after) return [p, ...after];
    }
    return null;
  };
  return order(left, played) ?? left;
}

/** The face-offs for `players` (2 to 8 ids) over `rounds` rounds. */
export function scheduleFor(players: string[], rounds: number): Pairing[] {
  const out: Pairing[] = [];
  if (players.length >= TWO_EACH_FROM) {
    for (let r = 0; r < rounds; r++) out.push(...spread(twoEach(players, r), out));
    return out;
  }
  const pairs = ROUND[players.length] ?? [];
  for (let r = 0; r < rounds; r++)
    for (const [x, y] of pairs) out.push({ round: r, ...(r % 2 ? { a: players[y], b: players[x] } : { a: players[x], b: players[y] }) });
  return out;
}

/**
 * The schedule once someone joins during face-off `index`: they face each of `others` in this round and every one after
 * it (or two of them, once that makes 5 players). What's been played (and the one on now) stays as it was; after it,
 * nobody plays twice in a row where that can be helped.
 */
export function withNewcomer(schedule: Pairing[], index: number, id: string, others: string[], rounds: number): Pairing[] {
  const out = schedule.slice(0, index + 1);
  if (others.length + 1 >= TWO_EACH_FROM) return [...out, ...twoEachWithNewcomer(schedule, index, id, others, rounds)];
  for (let round = out.at(-1)?.round ?? 0; round < rounds; round++) {
    const left = [
      ...schedule.slice(index + 1).filter((p) => p.round === round),
      ...others.map((other, i) => ((i + round) % 2 ? { a: other, b: id, round } : { a: id, b: other, round })),
    ];
    while (left.length) {
      const last = out.at(-1);
      const rested = left.findIndex((p) => !last || ![p.a, p.b].some((x) => x === last.a || x === last.b));
      out.push(...left.splice(Math.max(0, rested), 1));
    }
  }
  return out;
}

/**
 * What's left to play once someone joins and it's two each. In the round that's on, they step in between a pair still to
 * play (a-b becomes a-them and them-b), so nobody else plays more than they would have; with no pair left, they face two
 * of the players not in the face-off on now. The rounds after it start afresh, with everyone who's here.
 */
function twoEachWithNewcomer(schedule: Pairing[], index: number, id: string, others: string[], rounds: number): Pairing[] {
  const played = schedule.slice(0, index + 1);
  const now = played.at(-1);
  const round = now?.round ?? 0;
  const left = schedule.slice(index + 1).filter((p) => p.round === round);
  const split = left.map((p) => others.includes(p.a) && others.includes(p.b)).lastIndexOf(true);
  const [a, b] = split < 0 ? others.filter((o) => o !== now?.a && o !== now?.b) : [left[split].a, left[split].b];
  if (split >= 0) left.splice(split, 1);
  left.push({ a, b: id, round }, { a: id, b, round });
  const out = spread(left, played);
  for (const p of scheduleFor([...others, id], rounds)) if (p.round > round) out.push(p);
  return out;
}

/** The first face-off from number `from` on with both players still here, or -1: ones with someone who's left are skipped. */
export const nextFaceoff = (schedule: { a: string; b: string }[], from: number, here: { id: string }[]): number =>
  schedule.findIndex(({ a, b }, i) => i >= from && [a, b].every((id) => here.some((p) => p.id === id)));

/** Face-offs in each round, for this many players. */
export const perRound = (players: number): number => (players >= TWO_EACH_FROM ? players : (ROUND[players] ?? []).length);
