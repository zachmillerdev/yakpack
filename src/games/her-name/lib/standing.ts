// Where your Name them all list ranks among every player's, by how many women are on it.
import { playerCount, topPercent, type ScoreCounts } from "../../../lib/daily/daily";

/** A percentile of a handful of people says nothing, so it shows from this many players, you included. */
const ENOUGH = 10;

export interface Standing {
  rank: number;
  players: number;
  /** "Top 8%", or null with too few players. */
  top: number | null;
  /** To pass the next player up, or if you're first, how far ahead you are. Null when you're the only one. */
  gap: { names: number; label: string } | null;
}

/** Your standing with `count` names, given the other players' lists ([names, players]). Null until you've named someone. */
export function standing(count: number, others: ScoreCounts): Standing | null {
  if (!count) return null;
  const longer = others.filter(([n]) => n > count);
  const rank = 1 + playerCount(longer);
  const players = 1 + playerCount(others);
  const next = Math.min(...longer.map(([n]) => n));
  const second = Math.max(...others.map(([n]) => n));
  return {
    rank,
    players,
    top: players < ENOUGH ? null : topPercent([...others, [count, 1]], count),
    gap: !others.length
      ? null
      : longer.length
        ? { names: next - count + 1, label: `to pass #${rank - longer.find(([n]) => n === next)![1]}` }
        : count === second
          ? { names: 1, label: "to break the tie" }
          : { names: count - second, label: "ahead of #2" },
  };
}
