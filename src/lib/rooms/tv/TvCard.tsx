// On the phones, in a room's lobby: whether a TV is showing the room (see TvStage.tsx).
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
 * Once a TV is showing the room (made on the TV, at /tv), that it's connected, which the host can undo (`onDrop`).
 */
export function TvCard({ screens, isHost, onDrop }: { screens: number; isHost: boolean; onDrop: () => void }) {
  if (screens === 0) return null;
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
