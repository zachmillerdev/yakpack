// Pieces a Hivemind room's screens share, on phones and on a TV: a player's dot, a bet's hexagon, and the revealed answers
// in their groups.
import { type CSSProperties, type ReactNode, useEffect, useState } from "react";
import { PLAYER_COLORS, type PublicPlayer, type RoomView } from "../protocol";
import type { useRoom } from "../lib/useRoom";
import type { Mode } from "../settings";
import { isPending } from "../../../lib/rooms/predict";
import ui from "../../../lib/ui/ui.module.css";
import styles from "../Hivemind.module.css";
import { DotBee } from "./Bees";
import bees from "./Bees.module.css";

export type Send = ReturnType<typeof useRoom>["send"];
export type Pending = ReturnType<typeof useRoom>["pending"];

export const tint = (color: number) => ({ "--c": PLAYER_COLORS[color] }) as CSSProperties;

/** `bee`: it turns into one for a second, from when this is first true. */
export function Dot({ player, bee = false }: { player: { color: number }; bee?: boolean }) {
  return (
    <span className={`${styles.dot} ${bee ? bees.asBee : ""}`} style={tint(player.color)} aria-hidden="true">
      {bee && <DotBee />}
    </span>
  );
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
  /** Matching: the host said it doesn't count. */
  out: boolean;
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
      const out = room.settings.mode === "match" && room.answers.some((a) => a.home === first.home && a.ruling === false);
      return { id: first.home, text: first.text, out, answers, times: Math.max(...answers.flatMap((a) => a.players.map((p) => p.times))) };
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

/** Why an answer scored nothing. */
function whyNot(g: Group, mode: Mode): string {
  const said = g.answers.flatMap((a) => a.players).length;
  if (mode === "match") return g.out ? "Doesn't count" : "No match";
  return said > 1 ? `${said} said it` : "The host said no";
}

/** An answer, and what it multiplied the bets by, or why it didn't score. */
export const GroupText = ({ group: g, mode }: { group: Group; mode: Mode }) => (
  <span className={styles.groupText}>
    {g.text} {g.times > 1 && <b className={styles.times}>×{g.times}</b>}
    {!g.times && <small className={styles.whyNot}>{whyNot(g, mode)}</small>}
  </span>
);

/** Who gave an answer and what they bet on it: gold if it scores, with what a match makes it. */
export const Bet = ({ player: p, you }: { player: Player; you: string }) => (
  <span className={styles.giver}>
    <Dot player={p} />
    <span className={styles.giverName}>{p.id === you ? "You" : p.name}</span>
    <Hex className={p.times ? styles.hexWon : styles.hexLost}>
      <span className={ui.srOnly}>bet </span>
      {p.bet}
    </Hex>
    {p.times > 1 && <span className={styles.pays}>+{p.bet * p.times}</span>}
  </span>
);

/** The players still here who didn't answer. */
export const missedBy = (room: RoomView) => room.players.filter((p) => room.missed.includes(p.id));

/** "Ann", "Ann and Bob", "Ann, Bob and Cy". */
export const list = (names: string[]) => (names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`);

/** What everyone but the host is waiting for. */
export function waitingFor(room: RoomView): string {
  const host = room.players.find((p) => p.isHost);
  if (!host) return "Waiting for the host";
  if (!host.connected) return `${host.name} lost connection. Someone else takes over soon.`;
  if (room.phase !== "reveal") return `Waiting for ${host.name}`;
  return `${host.name} is ${room.settings.mode === "match" ? "matching" : "checking"} answers`;
}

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
        <p>{waitingFor(room)}</p>
      )}
    </div>
  );
}
