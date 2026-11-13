import ui from "./ui.module.css";

/**
 * Covers the whole room while the connection to it is down: nothing on the page works until it's back (the server
 * holds the game state), so this is the only thing worth showing. Used by every room-based game.
 */
export default function Reconnecting({ onLeave }: { onLeave: () => void }) {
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
