import { useEffect, useState } from "react";
import ui from "./ui.module.css";

const SHOW_AFTER_MS = 1500;

/**
 * Covers the whole room while the connection to it is down: nothing on the page works until it's back (the server
 * holds the game state), so this is the only thing worth showing. Used by every room-based game.
 *
 * With `onPlayHere`, the room was opened in another tab, which took over: this one waits, with a way to take it back.
 */
export default function Reconnecting({ onLeave, onPlayHere }: { onLeave: () => void; onPlayHere?: () => void }) {
  // Most drops are over in a second (a deploy, a network blip), so only cover the page if it takes longer.
  const [show, setShow] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setShow(true), SHOW_AFTER_MS);
    return () => clearTimeout(t);
  }, []);
  if (onPlayHere) {
    return (
      <div className={ui.reconnecting} role="alertdialog" aria-live="assertive" aria-label="Open in another tab">
        <div className={ui.reconnectingBox}>
          <span className={ui.reconnectingLine}>This game is open in another tab.</span>
          <button className={ui.btn} type="button" onClick={onPlayHere}>
            Play here
          </button>
          <button className={ui.reconnectingLeave} type="button" onClick={onLeave}>
            Leave room
          </button>
        </div>
      </div>
    );
  }
  if (!show) return null;
  return (
    <div className={ui.reconnecting} role="alertdialog" aria-live="assertive" aria-label="Reconnecting">
      <div className={ui.reconnectingBox}>
        <span className={ui.reconnectingLine}>
          <span className={ui.spinner} aria-hidden="true" />
          Reconnecting…
        </span>
        {/* A way out, in case the connection never comes back. */}
        <button className={ui.reconnectingLeave} type="button" onClick={onLeave}>
          Leave room
        </button>
      </div>
    </div>
  );
}
