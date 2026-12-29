// Switching a room to another game (switch.ts): the host's Game card in the lobby, following a move to the other
// game's room, and the note there saying who switched.
import { useEffect, useState, type ReactNode } from "react";
import { useLocation, useNavigate } from "react-router";
import { FROM_FRIENDS, FROM_HOME, useFromState } from "../daily/useBackToDaily";
import { ROOM_GAMES } from "../../games/list";
import { MAX_PLAYERS as BETCHA_MAX } from "../../games/betcha/settings";
import { LOGOS } from "./logos";
import { readySwitch } from "./newRoom";
import type { MovedMessage, SwitchGame } from "./switch";
import ui from "../ui/ui.module.css";
import styles from "./GameSwitch.module.css";

/** Games that take fewer players than a room can have. */
const TAKES: Partial<Record<SwitchGame, number>> = { betcha: BETCHA_MAX };

/**
 * The lobby's Game bar, at the top: the game being played, for everyone. The host also gets Change, which opens a
 * sheet with a tile for each game (the current one marked "Playing"); picking another moves the whole room there. It's
 * one line however many games there are. `titleClass`: the game's own panel-heading style, for the sheet's title. `name`: the game's name as its logo
 * writes it (its colours), for the bar; its plain name otherwise.
 */
export function GameSwitch({
  current,
  code,
  players,
  isHost,
  titleClass,
  name,
  switching,
  onSwitch,
}: {
  current: SwitchGame;
  /** The room's code. */
  code: string;
  /** How many are in the room, to say if a game's too small for them. */
  players: number;
  isHost: boolean;
  titleClass: string;
  name?: ReactNode;
  /** On the way to another game (what's been sent: useRoomSocket's `pending`). */
  switching: { type: string; game?: SwitchGame }[];
  onSwitch: (game: SwitchGame) => void;
}) {
  const [open, setOpen] = useState(false);
  const next = switching.find((m) => m.type === "switchGame")?.game;
  const game = ROOM_GAMES.find((g) => g.slug === current)!;
  const pick = () => {
    readySwitch(code);
    setOpen(true);
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      <section className={`${ui.panel} ${styles.bar}`} aria-label="Game">
        <img src={`/icons/${game.slug}.svg`} alt="" />
        <p>
          <span className={styles.barLabel}>Game</span>
          <strong>{name ?? game.name}</strong>
        </p>
        {isHost && (
          <button className={ui.btn} type="button" aria-haspopup="dialog" onClick={pick}>
            Change
          </button>
        )}
      </section>
      {open && (
        <div className={styles.sheetBack} onClick={() => setOpen(false)}>
          <section
            className={`${ui.panel} ${styles.sheet}`}
            role="dialog"
            aria-modal="true"
            aria-labelledby="game-sheet-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className={styles.sheetHead}>
              <h3 id="game-sheet-title" className={titleClass}>
                Pick a game
              </h3>
              <button className={styles.close} type="button" aria-label="Close" onClick={() => setOpen(false)}>
                ×
              </button>
            </div>
            <ul className={styles.tiles}>
              {ROOM_GAMES.map((g) => {
                const playing = g.slug === current;
                const takes = TAKES[g.slug];
                return (
                  <li key={g.slug}>
                    <button
                      type="button"
                      className={`${styles.tile} ${styles[g.slug]} ${playing ? styles.current : ""}`}
                      aria-pressed={playing}
                      disabled={playing || next != null}
                      onClick={() => onSwitch(g.slug)}
                    >
                      <img src={`/icons/${g.slug}.svg`} alt="" />
                      <span>
                        <span className={styles.logo} aria-hidden="true">
                          {LOGOS[g.slug]}
                        </span>
                        <span className={ui.srOnly}>{g.name}</span>
                        {playing ? (
                          <small>Playing</small>
                        ) : next === g.slug ? (
                          <small>Switching…</small>
                        ) : takes && players > takes ? (
                          <small className={styles.small}>
                            Only {takes} can play, you have {players}
                          </small>
                        ) : null}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        </div>
      )}
    </>
  );
}

/** How a page is opened after a move: who you are, and who switched (and where the room was opened from, useOpenedFrom). */
interface MoveState {
  name: string;
  movedBy: string;
  from?: string;
}

/** Once the room's moved to another game, go to that game's room, as the same name. */
export function useFollowMove(moved: MovedMessage | null, name: string): void {
  const navigate = useNavigate();
  const from = useOpenedFrom();
  useEffect(() => {
    if (!moved) return;
    // A room opened from Yak Pack's home or Friends page still leaves to it after a switch.
    const state: MoveState = { name, movedBy: moved.by, ...(from ? { from } : {}) };
    void navigate(`/${moved.game}?room=${moved.code}`, { replace: true, state });
  }, [moved, name, navigate, from]);
}

/**
 * The page this game's was opened from to make or join a room, if that's Yak Pack's home page or the Friends page, so
 * leaving the room goes back there. Read once: entering and leaving a room change the address and lose the state.
 */
export function useOpenedFrom(): string | null {
  const from = useFromState()?.from;
  const [opened] = useState(from === FROM_HOME.from || from === FROM_FRIENDS.from ? from : null);
  return opened;
}

/** On a game's page: arrived by a move (useFollowMove), so the name to join as, and who switched. */
export function useArrivedByMove(): MoveState | null {
  const state = useLocation().state as Partial<MoveState> | null;
  return state?.name && state.movedBy ? { name: state.name, movedBy: state.movedBy } : null;
}

/** In the lobby after a move: who switched to this game (not shown to whoever did). */
export function MovedNote({ by, game }: { by: string; game: SwitchGame }) {
  const name = ROOM_GAMES.find((g) => g.slug === game)?.name ?? game;
  return (
    <section className={`${ui.panel} ${styles.moved}`} role="status">
      <img src={`/icons/${game}.svg`} alt="" />
      <p>
        <strong>
          {by} switched to {name}.
        </strong>
        <br />
        <span className={ui.muted}>Same room, same players.</span>
      </p>
    </section>
  );
}
