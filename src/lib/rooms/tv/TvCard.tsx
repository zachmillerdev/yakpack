// On the host's phone, in a room's lobby: a TV can show the room (see TvStage.tsx).
import ui from "../../../games/ballpark/components/ui.module.css";
import tv from "./tv.module.css";

export function TvIcon() {
  return (
    <svg viewBox="0 0 24 24" className={tv.tvIcon} aria-hidden="true">
      <rect x="3" y="4" width="18" height="13" rx="2" />
      <path d="M8 21h8M12 17v4" />
    </svg>
  );
}

/**
 * The host's reminder that the room can be shown on a TV (/tv), or, once one is showing it, that it's connected,
 * which the host can undo (`onDrop`). Other players only see it once a TV is connected.
 */
export function TvCard({ screens, isHost, onDrop }: { screens: number; isHost: boolean; onDrop: () => void }) {
  if (screens > 0) {
    return (
      <div className={`${tv.tvCard} ${tv.tvOn}`}>
        <TvIcon />
        <strong className={tv.tvCardText}>TV connected</strong>
        {isHost && (
          <button className={`${ui.btn} ${tv.tvDrop}`} type="button" aria-label="Disconnect TV" title="Disconnect TV" onClick={onDrop}>
            ✕
          </button>
        )}
      </div>
    );
  }
  if (!isHost) return null;
  return (
    <div className={tv.tvCard}>
      <TvIcon />
      <span className={tv.tvCardText}>
        <strong>Playing on a TV?</strong> <span>Open {location.host}/tv there</span>
      </span>
    </div>
  );
}
