// The ready check before every game with friends (room-server.ts decides when it starts): each player's button, the ticks in
// the lists of players, and the 3-2-1 once everyone's ready. On your own there's nobody to check, so it's just Start game.
import type { ReactNode } from "react";
import type { ReadyCheck } from "./protocol";
import BusyButton from "../ui/BusyButton";
import { useTap } from "../useTap";
import { useTicks } from "../useTicks";
import { useNow } from "./useRoomSocket";
import ui from "../ui/ui.module.css";
import styles from "./Ready.module.css";

interface Player {
  id: string;
  name: string;
  isHost: boolean;
}

const countOf = (check: ReadyCheck) => check.ready.length + check.waiting.length;

/** "Ann", "Ann and Bob", or how many, when it's a lot. */
function whoIsLeft(check: ReadyCheck, players: Player[]): string {
  const names = players.filter((p) => check.waiting.includes(p.id)).map((p) => p.name);
  if (names.length > 3) return `${names.length} players`;
  return names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
}

function Mark({ ready }: { ready: boolean }) {
  return (
    <span className={`${styles.mark} ${ready ? styles.on : ""}`} role="img" aria-label={ready ? "Ready" : "Not ready"}>
      {ready && (
        <svg viewBox="0 0 16 16" aria-hidden="true">
          <path d="M3.5 8.5l3 3 6-7" />
        </svg>
      )}
    </span>
  );
}

/**
 * Whether a player's ready: a tick, or a dashed circle until then. Nothing for someone who's away, during a game, or when
 * you're on your own. `space`: leave room for the button that other rows end with, so the ticks line up.
 */
export function ReadyMark({ check, id, space }: { check: ReadyCheck | null; id: string; space?: boolean }) {
  if (!check || countOf(check) < 2) return null;
  const ready = check.ready.includes(id);
  if (!ready && !check.waiting.includes(id)) return null;
  return (
    <span className={`${styles.at} ${space ? styles.space : ""}`}>
      <Mark ready={ready} />
    </span>
  );
}

/** A player's score in the final standings, with their tick before it. */
export function ReadyScore({ check, id, children }: { check: ReadyCheck | null; id: string; children: ReactNode }) {
  if (!check || countOf(check) < 2) return children;
  return (
    <span className={styles.score}>
      <ReadyMark check={check} id={id} />
      {children}
    </span>
  );
}

interface Props {
  room: { ready: ReadyCheck | null; players: Player[]; screens: number };
  you: string;
  send: (msg: { type: "ready"; ready: boolean } | { type: "lobby" }) => void;
  /** After a game: the button says Play again, and the host can go back to the lobby to change the settings. */
  again?: boolean;
  /** How many players the game needs. */
  min?: number;
  className?: string;
  /** In the middle of its panel, not at the start. */
  center?: boolean;
}

/**
 * Your button, and who the game's waiting for. In its panel on a desktop, and in a bar that stays at the bottom of a phone.
 * Put it where a desktop shows it.
 */
export function ReadyBar({ room, you, send, again, min = 1, className = "", center }: Props) {
  const check = room.ready;
  const ready = !!check?.ready.includes(you);
  const tap = useTap(() => send({ type: "ready", ready: !ready }));
  const settings = useTap(() => send({ type: "lobby" }));
  if (!check) return null;
  const count = countOf(check);
  const alone = count < 2;
  const isHost = room.players.some((p) => p.id === you && p.isHost);
  return (
    <>
      <div className={`${styles.bar} ${center ? styles.center : ""} ${className}`}>
        {!alone && (
          <p className={styles.note} role="status">
            {!check.waiting.length
              ? "Everyone's ready"
              : ready
                ? `Waiting for ${whoIsLeft(check, room.players)}`
                : `${check.ready.length} of ${count} ready`}
          </p>
        )}
        <div className={styles.buttons}>
          {ready && !alone ? (
            <button className={`${ui.btn} ${styles.done}`} type="button" aria-pressed="true" {...tap}>
              <Mark ready />
              You're ready
            </button>
          ) : (
            // (On your own, being ready starts the game: a spinner until it does.)
            <BusyButton type="button" busy={ready} disabled={count < min} {...tap}>
              {again ? "Play again" : alone ? "Start game" : "I'm ready"}
            </BusyButton>
          )}
          {again && isHost && (
            <button className={ui.btn} type="button" {...settings}>
              Change settings
            </button>
          )}
        </div>
      </div>
      {/* (A TV in the room counts down, and ticks, for everyone.) */}
      {check.startsAt && <Countdown startsAt={check.startsAt} sounds={!room.screens} />}
    </>
  );
}

/** Everyone's ready: 3, 2, 1, over the whole screen. */
function Countdown({ startsAt, sounds }: { startsAt: number; sounds: boolean }) {
  const now = useNow(true);
  const left = Math.min(3, Math.max(1, Math.ceil((startsAt - now) / 1000)));
  useTicks(left, sounds);
  return (
    <div className={styles.countdown} role="status">
      <strong key={left}>{left}</strong>
      <span>Everyone's ready</span>
    </div>
  );
}

/** On a TV, in the lobby and at the end: who the game's waiting for (then the 3-2-1), before `children`, the game's settings. */
export function TvReady({ room, className, children }: { room: Props["room"]; className?: string; children?: ReactNode }) {
  const check = room.ready;
  if (!check) return null;
  const count = countOf(check);
  const host = room.players.find((p) => p.isHost);
  return (
    <>
      <p className={className}>
        {!count
          ? "Waiting for players"
          : count < 2
            ? `Waiting for ${host?.name ?? "players"} to start`
            : check.waiting.length
              ? `${check.ready.length} of ${count} ready · waiting for ${whoIsLeft(check, room.players)}`
              : "Everyone's ready"}
        {children && <> · {children}</>}
      </p>
      {check.startsAt && <Countdown startsAt={check.startsAt} sounds />}
    </>
  );
}
