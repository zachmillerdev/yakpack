// The order of a game's face-offs. A round is every pair facing off once; in the next round the other player of each
// pair bids first. With 4 players, nobody plays two face-offs in a row within a round.

/** Who faces off, `a` bidding first, and in which round (0 first). */
export interface Pairing {
  a: string;
  b: string;
  round: number;
}

/** Every pair once, as indexes into the players: who bids first, then the other. */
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

/** The face-offs for `players` (2 to 4 ids) over `rounds` rounds: odd rounds swap who bids first. */
export function scheduleFor(players: string[], rounds: number): Pairing[] {
  const pairs = ROUND[players.length] ?? [];
  const out: Pairing[] = [];
  for (let r = 0; r < rounds; r++)
    for (const [x, y] of pairs) out.push({ round: r, ...(r % 2 ? { a: players[y], b: players[x] } : { a: players[x], b: players[y] }) });
  return out;
}

/**
 * The schedule once someone joins during face-off `index`: they face each of `others` in this round and every one after
 * it. What's been played (and the one on now) stays as it was; after it, nobody plays twice in a row where that can be
 * helped.
 */
export function withNewcomer(schedule: Pairing[], index: number, id: string, others: string[], rounds: number): Pairing[] {
  const out = schedule.slice(0, index + 1);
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

/** The first face-off from number `from` on with both players still here, or -1: ones with someone who's left are skipped. */
export const nextFaceoff = (schedule: { a: string; b: string }[], from: number, here: { id: string }[]): number =>
  schedule.findIndex(({ a, b }, i) => i >= from && [a, b].every((id) => here.some((p) => p.id === id)));

/** Face-offs in each round, for this many players. */
export const perRound = (players: number): number => (ROUND[players] ?? []).length;
