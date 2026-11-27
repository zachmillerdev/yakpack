// Switching a room to another game (switch.ts): the host's Game card in the lobby, following a move to the other
// game's room, and the note there saying who switched.
import { useEffect, useState, type ReactNode } from "react";
import { useLocation, useNavigate } from "react-router";
import { FROM_HOME, useFromHome } from "../daily/useBackToDaily";
import { SWITCH_GAMES, type MovedMessage, type SwitchGame } from "./switch";
import ui from "../../games/ballpark/components/ui.module.css";
import styles from "./GameSwitch.module.css";

/** Each game's name as its logo writes it, for its tile (coloured by GameSwitch.module.css, in the game's own look). */
const LOGOS: Record<SwitchGame, ReactNode> = {
  slice: "Slice",
  ballpark: (
    <>
      Ball<span>park</span>
    </>
  ),
  dibs: (
    <>
      Dib<span>s</span>
    </>
  ),
  betcha: (
    <>
      Bet<span>cha</span>
    </>
  ),
  offside: "Offside",
};

/**
 * The lobby's Game bar, at the top: the game being played, for everyone. The host also gets Change, which opens a
 * sheet with a tile for each game (the current one marked "Playing"); picking another moves the whole room there. It's
 * one line however many games there are. `tv`: a TV's showing the room, so games without a TV screen are off ("Not on
 * TV"). `titleClass`: the game's own panel-heading style, for the sheet's title. `name`: the game's name as its logo
 * writes it (its colours), for the bar; its plain name otherwise.
 */
export function GameSwitch({
  current,
  isHost,
  tv = false,
  titleClass,
  name,
  onSwitch,
}: {
  current: SwitchGame;
  isHost: boolean;
  tv?: boolean;
  titleClass: string;
  name?: ReactNode;
  onSwitch: (game: SwitchGame) => void;
}) {
  const [open, setOpen] = useState(false);
  const [switching, setSwitching] = useState<SwitchGame | null>(null);
  const game = SWITCH_GAMES.find((g) => g.id === current)!;

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      <section className={`${ui.panel} ${styles.bar}`} aria-label="Game">
        <img src={`/icons/${game.id}.svg`} alt="" />
        <p>
          <span className={styles.barLabel}>Game</span>
          <strong>{name ?? game.name}</strong>
        </p>
        {isHost && (
          <button className={ui.btn} type="button" aria-haspopup="dialog" onClick={() => setOpen(true)}>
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
            <p className={ui.muted}>Everyone in the room moves with you.</p>
            <ul className={styles.tiles}>
              {SWITCH_GAMES.map((g) => {
                const playing = g.id === current;
                const noTv = tv && !g.tv && !playing;
                return (
                  <li key={g.id}>
                    <button
                      type="button"
                      className={`${styles.tile} ${styles[g.id]} ${playing ? styles.current : ""} ${noTv ? styles.off : ""}`}
                      aria-pressed={playing}
                      disabled={playing || noTv || switching != null}
                      onClick={() => {
                        setSwitching(g.id);
                        onSwitch(g.id);
                      }}
                    >
                      <img src={`/icons/${g.id}.svg`} alt="" />
                      <span>
                        <span className={styles.logo} aria-hidden="true">
                          {LOGOS[g.id]}
                        </span>
                        <span className={ui.srOnly}>{g.name}</span>
                        {playing ? (
                          <small>Playing</small>
                        ) : noTv ? (
                          <small>Not on TV</small>
                        ) : switching === g.id ? (
                          <small>Switching…</small>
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

/** How a page is opened after a move: who you are, and who switched (and FROM_HOME's `from`, if the room was). */
interface MoveState {
  name: string;
  movedBy: string;
  from?: string;
}

/** Once the room's moved to another game, go to that game's room, as the same name. */
export function useFollowMove(moved: MovedMessage | null, name: string): void {
  const navigate = useNavigate();
  const fromHome = useOpenedFromHome();
  useEffect(() => {
    if (!moved) return;
    // A room opened from Yak Pack's home page still leaves to it after a switch.
    const state: MoveState = { name, movedBy: moved.by, ...(fromHome ? FROM_HOME : {}) };
    void navigate(`/${moved.game}?room=${moved.code}`, { replace: true, state });
  }, [moved, name, navigate, fromHome]);
}

/**
 * Whether this game's page was opened from Yak Pack's home page (Create a room or Join there, with FROM_HOME), so
 * leaving the room goes back there. Read once: entering and leaving a room change the address and lose the state.
 */
export function useOpenedFromHome(): boolean {
  const fromHome = useFromHome();
  const [opened] = useState(fromHome);
  return opened;
}

/** On a game's page: arrived by a move (useFollowMove), so the name to join as, and who switched. */
export function useArrivedByMove(): MoveState | null {
  const state = useLocation().state as Partial<MoveState> | null;
  return state?.name && state.movedBy ? { name: state.name, movedBy: state.movedBy } : null;
}

/** In the lobby after a move: who switched to this game (not shown to whoever did). */
export function MovedNote({ by, game }: { by: string; game: SwitchGame }) {
  const name = SWITCH_GAMES.find((g) => g.id === game)?.name ?? game;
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
