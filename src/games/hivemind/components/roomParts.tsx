// Pieces a Hivemind room's screens share, on phones and on a TV: a player's dot, a bet's hexagon, and the revealed answers
// in their groups.
import type { CSSProperties, ReactNode } from "react";
import { PLAYER_COLORS, type PublicPlayer, type RoomView } from "../protocol";
import { answerKey, pointsOf } from "../rules";
import type { useRoom } from "../lib/useRoom";
import styles from "../Hivemind.module.css";

export type Send = ReturnType<typeof useRoom>["send"];
export type Pending = ReturnType<typeof useRoom>["pending"];

export const tint = (color: number) => ({ "--c": PLAYER_COLORS[color] }) as CSSProperties;

export function Dot({ player }: { player: { color: number } }) {
  return <span className={styles.dot} style={tint(player.color)} aria-hidden="true" />;
}

/** A bet, in a cell of the honeycomb. */
export function Hex({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <span className={`${styles.hex} ${className}`}>{children}</span>;
}

export const rightLine = (room: RoomView, p: PublicPlayer) => `${p.right} of ${room.count} right`;

export interface Group {
  id: string;
  /** What's shown for the group: its first answer as typed. */
  text: string;
  counts: boolean;
  /** Its players score. */
  scores: boolean;
  /** `text` only when they wrote it another way ("Pop", joined with "Soda"). */
  players: { id: string; name: string; color: number; bet: number; text: string | null }[];
}

/** The revealed answers in their groups, in the order they came in: a fix doesn't move the rest around. */
export function groupsOf(room: RoomView): Group[] {
  const groups = new Map<string, Group>();
  for (const a of room.answers) {
    const lead = room.answers.find((o) => o.playerId === a.group) ?? a;
    const group = groups.get(a.group) ?? {
      id: a.group,
      text: lead.text,
      counts: a.counts,
      scores: pointsOf(room.answers, a.playerId, room.settings.mode) > 0,
      players: [],
    };
    const text = answerKey(a.text) === answerKey(lead.text) ? null : a.text;
    group.players.push({ id: a.playerId, name: a.name, color: a.color, bet: a.bet, text });
    groups.set(a.group, group);
  }
  return [...groups.values()];
}

/** Who gave a group's answer, each with their bet: gold if it scored. */
export function GroupPlayers({ group, you }: { group: Group; you?: string }) {
  return (
    <span className={styles.givers}>
      {group.players.map((p) => (
        <span key={p.id} className={styles.giver}>
          <Dot player={p} />
          <span>
            {p.id === you ? "You" : p.name}
            {p.text && <small> “{p.text}”</small>}
          </span>
          <Hex className={group.scores ? styles.hexWon : styles.hexLost}>{group.scores ? `+${p.bet}` : p.bet}</Hex>
        </span>
      ))}
    </span>
  );
}

/** The players still here who didn't answer. */
export const missedBy = (room: RoomView) => room.players.filter((p) => !room.answers.some((a) => a.playerId === p.id));

/** "Ann", "Ann and Bob", "Ann, Bob and Cy". */
export const list = (names: string[]) => (names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`);
