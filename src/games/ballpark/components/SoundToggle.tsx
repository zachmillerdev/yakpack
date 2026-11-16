import { play, setMuted, useMuted } from "../../../lib/sound";
import ui from "./ui.module.css";

/** Turns the game's sound effects on or off on this device (remembered for next time). Used by every room. */
export default function SoundToggle({ className = "" }: { className?: string }) {
  const muted = useMuted();
  const toggle = () => {
    setMuted(!muted);
    // A tick to confirm sound is on (and so you hear how loud it is).
    if (muted) play("tick");
  };
  return (
    <button
      className={`${ui.btn} ${ui.iconBtn} ${className}`}
      type="button"
      aria-pressed={!muted}
      aria-label={muted ? "Turn sound on" : "Turn sound off"}
      title={muted ? "Sound is off" : "Sound is on"}
      onClick={toggle}
    >
      <svg
        viewBox="0 0 24 24"
        width="18"
        height="18"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5H4z" fill="currentColor" />
        {muted ? (
          <path d="M16 9.5l5 5M21 9.5l-5 5" />
        ) : (
          <>
            <path d="M15.5 9a4.2 4.2 0 0 1 0 6" />
            <path d="M18.2 6.5a8 8 0 0 1 0 11" />
          </>
        )}
      </svg>
    </button>
  );
}
