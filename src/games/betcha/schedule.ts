// The order of a game's face-offs. A round is every pair facing off once; in the next round the other player of each
// pair bids first. With 4 players, nobody plays two face-offs in a row within a round.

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
export function scheduleFor(players: string[], rounds: number): { a: string; b: string }[] {
  const pairs = ROUND[players.length] ?? [];
  const out: { a: string; b: string }[] = [];
  for (let r = 0; r < rounds; r++)
    for (const [x, y] of pairs) out.push(r % 2 ? { a: players[y], b: players[x] } : { a: players[x], b: players[y] });
  return out;
}

/** The first face-off from number `from` on with both players still here, or -1: ones with someone who's left are skipped. */
export const nextFaceoff = (schedule: { a: string; b: string }[], from: number, here: { id: string }[]): number =>
  schedule.findIndex(({ a, b }, i) => i >= from && [a, b].every((id) => here.some((p) => p.id === id)));

/** Face-offs in each round, for this many players. */
export const perRound = (players: number): number => (ROUND[players] ?? []).length;
