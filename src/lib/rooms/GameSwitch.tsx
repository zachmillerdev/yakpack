// Switching a room to another game (switch.ts): the host's Game card in the lobby, following a move to the other
// game's room, and the note there saying who switched.
import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { SWITCH_GAMES, type MovedMessage, type SwitchGame } from "./switch";
import ui from "../../games/ballpark/components/ui.module.css";
import styles from "./GameSwitch.module.css";

/**
 * The host's Game card, at the bottom of the lobby: a tile for each game, the current one marked "Playing". Picking
 * another moves the whole room there. `tv`: a TV's showing the room, so games without a TV screen are off ("Not on
 * TV"). `titleClass`: the game's own panel-heading style.
 */
export function GameSwitch({
  current,
  tv = false,
  titleClass,
  onSwitch,
}: {
  current: SwitchGame;
  tv?: boolean;
  titleClass: string;
  onSwitch: (game: SwitchGame) => void;
}) {
  const [switching, setSwitching] = useState<SwitchGame | null>(null);
  return (
    <section className={ui.panel}>
      <h3 className={titleClass}>Game</h3>
      <ul className={styles.tiles}>
        {SWITCH_GAMES.map((g) => {
          const playing = g.id === current;
          const noTv = tv && !g.tv && !playing;
          return (
            <li key={g.id}>
              <button
                type="button"
                className={`${styles.tile} ${playing ? styles.current : ""} ${noTv ? styles.off : ""}`}
                aria-pressed={playing}
                disabled={playing || noTv || switching != null}
                onClick={() => {
                  setSwitching(g.id);
                  onSwitch(g.id);
                }}
              >
                <img src={`/icons/${g.id}.svg`} alt="" />
                <span>
                  {g.name}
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
  );
}

/** How a page is opened after a move: who you are, and who switched. */
interface MoveState {
  name: string;
  movedBy: string;
}

/** Once the room's moved to another game, go to that game's room, as the same name. */
export function useFollowMove(moved: MovedMessage | null, name: string): void {
  const navigate = useNavigate();
  useEffect(() => {
    if (!moved) return;
    const state: MoveState = { name, movedBy: moved.by };
    void navigate(`/${moved.game}?room=${moved.code}`, { replace: true, state });
  }, [moved, name, navigate]);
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
