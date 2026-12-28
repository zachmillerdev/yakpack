// Pieces a Hivemind room's screens share, on phones and on a TV: a player's dot, a bet's hexagon, and the revealed answers
// in their groups.
import { type CSSProperties, type ReactNode, useEffect, useState } from "react";
import { PLAYER_COLORS, type PublicPlayer, type RoomView } from "../protocol";
import type { useRoom } from "../lib/useRoom";
import { isPending } from "../../../lib/rooms/predict";
import ui from "../../../lib/ui/ui.module.css";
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

export interface Player {
  id: string;
  name: string;
  color: number;
  bet: number;
  times: number;
  text: string;
}

/** Answers that are matched, as one. */
export interface Group {
  id: string;
  /** What's shown for the group: the answer the others were matched with, as typed. */
  text: string;
  /** What it multiplies bets by: 0 if nobody scored with it. */
  times: number;
  /** The different answers in it, that one first, with who gave each. */
  answers: { home: string; text: string; players: Player[] }[];
}

/** The revealed answers in their groups, in the order they came in. */
export function groupsOf(room: RoomView): Group[] {
  const homes = new Map<string, Group["answers"][number] & { group: string }>();
  for (const a of room.answers) {
    const answer = homes.get(a.home) ?? { home: a.home, group: a.group, text: a.text, players: [] };
    answer.players.push({ id: a.playerId, name: a.name, color: a.color, bet: a.bet, times: a.times, text: a.text });
    homes.set(a.home, answer);
  }
  const all = [...homes.values()];
  return all
    .filter((a) => a.group === a.home)
    .map((first) => {
      const answers = [first, ...all.filter((a) => a.group === first.home && a !== first)];
      return { id: first.home, text: first.text, answers, times: Math.max(...answers.flatMap((a) => a.players.map((p) => p.times))) };
    });
}

/** Everyone in a group, with what they wrote if it's another answer than the group's. */
export function Givers({ group: g, you }: { group: Group; you?: string }) {
  return g.answers.flatMap((a) =>
    a.players.map((p) => (
      <span key={p.id} className={styles.giver}>
        <Dot player={p} />
        <span className={styles.giverName}>
          {p.id === you ? "You" : p.name}
          {a !== g.answers[0] && <small> “{p.text}”</small>}
        </span>
        <Hex className={`${p.times ? styles.hexWon : styles.hexLost} ${p.bet * p.times > 99 ? styles.hexLong : ""}`}>
          {p.times ? `+${p.bet * p.times}` : p.bet}
        </Hex>
      </span>
    )),
  );
}

/** An answer, and what it multiplied the bets by. */
export const GroupText = ({ group: g }: { group: Group }) => (
  <span className={styles.groupText}>
    {g.text} {g.times > 1 && <b className={styles.times}>×{g.times}</b>}
  </span>
);

/** Who gave an answer and what they bet on it: gold if it scores. */
export const Bet = ({ player: p, you }: { player: Player; you: string }) => (
  <span className={styles.giver}>
    <Dot player={p} />
    <span className={styles.giverName}>{p.id === you ? "You" : p.name}</span>
    <Hex className={p.times ? styles.hexWon : styles.hexLost}>
      <span className={ui.srOnly}>bet </span>
      {p.bet}
    </Hex>
  </span>
);

/** The players still here who didn't answer. */
export const missedBy = (room: RoomView) => room.players.filter((p) => !room.answers.some((a) => a.playerId === p.id));

/** "Ann", "Ann and Bob", "Ann, Bob and Cy". */
export const list = (names: string[]) => (names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`);

/** The host's buttons ignore taps for this long, so a double tap on the last screen's can't do something on this one. */
const SETTLE_MS = 900;

/** Whether a screen's been open long enough for a tap to be meant for it. */
export function useSettled(): boolean {
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(true), SETTLE_MS);
    return () => clearTimeout(timer);
  }, []);
  return settled;
}

/** At the bottom of a reveal and the standings: the host's button to move on, and who everyone else is waiting for. */
export function NextBar(props: { room: RoomView; isHost: boolean; send: Send; pending: Pending; children: string }) {
  const { room, isHost, send, pending, children } = props;
  const settled = useSettled();
  return (
    <div className={styles.nextBar}>
      {isHost ? (
        <button
          className={`${ui.btn} ${ui.primary}`}
          type="button"
          disabled={!settled || isPending(pending, "next")}
          onClick={() => send({ type: "next" })}
        >
          {children}
        </button>
      ) : (
        <p>Waiting for {room.players.find((p) => p.isHost)?.name ?? "the host"}</p>
      )}
    </div>
  );
}
